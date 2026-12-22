/**
 * StudioFlow AI Video Studio Free v2 — Cloudflare Worker Orchestrator
 * Routes:
 *   GET  /api/health
 *   GET  /api/styles
 *   GET  /api/skills?platform=...&style=...&mode=...
 *   POST /api/script   -> Smart LLM Router (Groq -> OpenRouter -> Workers AI)
 *   POST /api/voice    -> Proxy to Arabic Voice Studio (uses env.STUDIO_API_TOKEN)
 *   POST /api/render   -> Dispatch GitHub Actions workflow_dispatch
 *   GET  /api/status   -> Poll GitHub Actions run status / R2 output URL
 */

import { buildSystemPrompt } from "./prompts.js";
import { PLATFORM_ROUTING, STYLE_CATALOG, selectActiveSkills } from "./skills-loader.js";
import { generateWithRouter } from "./llm-router.js";

function corsHeaders(origin, env) {
  const allowed = env.ALLOWED_ORIGINS || "*";
  const allowOrigin =
    allowed === "*"
      ? "*"
      : allowed.split(",").map((s) => s.trim()).includes(origin)
        ? origin
        : allowed.split(",")[0].trim();
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}

function jsonResponse(payload, status = 200, cors = {}) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors },
  });
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function handleScript(request, env, cors) {
  const body = await request.json().catch(() => null);
  if (!body || !body.input || !String(body.input).trim()) {
    return jsonResponse({ error: "Missing required field: input" }, 400, cors);
  }

  const opts = {
    mode: body.mode === "script" ? "script" : "idea",
    platform: String(body.platform || "instagram").toLowerCase(),
    style: String(body.style || "dark-comedy"),
    customStyle: String(body.custom_style || "").slice(0, 600),
    dialect: String(body.dialect || "eg"),
    archetype: String(body.archetype || "comedy"),
    durationSec: Math.min(180, Math.max(15, Number(body.duration_sec) || 45)),
    aspectRatio: ["9:16", "16:9", "1:1"].includes(body.aspect_ratio) ? body.aspect_ratio : "9:16",
    fps: [24, 30, 60].includes(Number(body.fps)) ? Number(body.fps) : 30,
    brandPreset: String(body.brand_preset || "none"),
    customBrand: String(body.custom_brand || "").slice(0, 400),
    // Optional preset only — strictly false unless explicitly enabled
    madarNoPrices: body.brand_preset === "madar" || body.madar_no_prices === true,
  };

  const skills = selectActiveSkills(opts);
  const systemPrompt = buildSystemPrompt({ ...opts, selectedSkillRules: skills.rules });
  const userPrompt =
    opts.mode === "script"
      ? `USER SCRIPT (keep exact wording, map to beats + Scene JSON):\n${String(body.input).trim()}`
      : `VIDEO IDEA:\n${String(body.input).trim()}\n\nMusic Mood/BPM preference: ${body.music_mood || "auto"} / ${body.bpm || "auto"}`;

  const generated = await generateWithRouter(env, systemPrompt, userPrompt);
  return jsonResponse(
    {
      ok: true,
      provider: generated.provider,
      model: generated.model,
      skills_used: skills.active_skill_ids,
      data: generated.result,
    },
    200,
    cors
  );
}

async function handleVoice(request, env, cors) {
  if (!env.STUDIO_API_TOKEN) {
    return jsonResponse(
      { error: "STUDIO_API_TOKEN secret is not configured on this Worker." },
      503,
      cors
    );
  }
  const base = (env.STUDIO_API_BASE || "https://arabic-voice-studio.pages.dev").replace(/\/$/, "");
  const body = await request.json().catch(() => null);
  if (!body || !body.action) {
    return jsonResponse({ error: "Missing required field: action (tts | podcast | transcribe)" }, 400, cors);
  }

  const endpointMap = {
    tts: "/api/tts",
    podcast: "/api/podcast",
    transcribe: "/api/transcribe",
  };
  const path = endpointMap[body.action];
  if (!path) {
    return jsonResponse({ error: "Unsupported voice action. Use tts, podcast, or transcribe." }, 400, cors);
  }

  // Enforce dry voice best practice (sfx: false) for clean mixing in FFmpeg
  const payload = { ...body.payload };
  if (body.action === "tts" || body.action === "podcast") {
    payload.sfx = false;
    delete payload.bed;
  }
  if (body.action === "transcribe") {
    payload.word_timestamps = true;
  }

  const upstream = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-token": env.STUDIO_API_TOKEN,
    },
    body: JSON.stringify(payload),
  });

  const contentType = upstream.headers.get("content-type") || "application/json";
  const responseBody = await upstream.arrayBuffer();
  return new Response(responseBody, {
    status: upstream.status,
    headers: { "Content-Type": contentType, ...cors },
  });
}

async function handleRender(request, env, cors) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return jsonResponse(
      {
        error: "GITHUB_TOKEN or GITHUB_REPO secret is not configured on this Worker.",
        hint: "Set via `npx wrangler secret put GITHUB_TOKEN` and `npx wrangler secret put GITHUB_REPO`.",
      },
      503,
      cors
    );
  }
  const body = await request.json().catch(() => null);
  if (!body || !body.scene_json) {
    return jsonResponse({ error: "Missing required field: scene_json" }, 400, cors);
  }

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const workflowFile = env.GITHUB_WORKFLOW_FILE || "render-video.yml";
  const ref = env.GITHUB_REF || "main";
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${workflowFile}/dispatches`;

  const ghRes = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "StudioFlow-Video-Worker/2.0",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ref,
      inputs: {
        job_id: jobId,
        scene_json_b64: toBase64Utf8(JSON.stringify(body.scene_json)),
        words_json_b64: body.words_json ? toBase64Utf8(JSON.stringify(body.words_json)) : "",
        voice_url: String(body.voice_url || ""),
        style: String(body.style || body.scene_json?.meta?.style || "dark-comedy"),
        dry_run: body.dry_run ? "true" : "false",
      },
    }),
  });

  if (!ghRes.ok) {
    const errText = await ghRes.text();
    return jsonResponse({ error: "GitHub dispatch failed", status: ghRes.status, detail: errText.slice(0, 400) }, 502, cors);
  }

  const r2Url = env.R2_PUBLIC_BASE_URL
    ? `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/renders/${jobId}.mp4`
    : null;

  return jsonResponse(
    {
      ok: true,
      job_id: jobId,
      status: "queued",
      r2_output_url: r2Url,
      actions_url: `https://github.com/${env.GITHUB_REPO}/actions/workflows/${workflowFile}`,
    },
    202,
    cors
  );
}

async function handleStatus(urlObj, env, cors) {
  const jobId = urlObj.searchParams.get("job_id") || "";
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return jsonResponse({ ok: true, job_id: jobId, status: "unconfigured", note: "GitHub secrets not set" }, 200, cors);
  }
  const ghRes = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/runs?per_page=10`,
    {
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "StudioFlow-Video-Worker/2.0",
      },
    }
  );
  if (!ghRes.ok) {
    return jsonResponse({ error: "Failed to poll GitHub Actions runs" }, 502, cors);
  }
  const data = await ghRes.json();
  const runs = (data.workflow_runs || []).map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    conclusion: r.conclusion,
    created_at: r.created_at,
    html_url: r.html_url,
  }));
  const r2Url =
    jobId && env.R2_PUBLIC_BASE_URL
      ? `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/renders/${jobId}.mp4`
      : null;

  return jsonResponse({ ok: true, job_id: jobId, r2_output_url: r2Url, recent_runs: runs }, 200, cors);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "*";
    const cors = corsHeaders(origin, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const urlObj = new URL(request.url);
    const path = urlObj.pathname;

    try {
      if (path === "/api/health" && request.method === "GET") {
        return jsonResponse(
          {
            ok: true,
            service: "studioflow-video-worker",
            version: "1.0.0",
            configured: {
              groq: Boolean(env.GROQ_API_KEY),
              openrouter: Boolean(env.OPENROUTER_API_KEY),
              workers_ai: Boolean(env.AI),
              voice_studio: Boolean(env.STUDIO_API_TOKEN),
              github_actions: Boolean(env.GITHUB_TOKEN && env.GITHUB_REPO),
              r2: Boolean(env.R2_PUBLIC_BASE_URL),
            },
          },
          200,
          cors
        );
      }

      if (path === "/api/styles" && request.method === "GET") {
        return jsonResponse({ ok: true, styles: STYLE_CATALOG }, 200, cors);
      }

      if (path === "/api/skills" && request.method === "GET") {
        const platform = urlObj.searchParams.get("platform") || "instagram";
        const style = urlObj.searchParams.get("style") || "dark-comedy";
        const mode = urlObj.searchParams.get("mode") || "idea";
        return jsonResponse(
          {
            ok: true,
            platforms: Object.keys(PLATFORM_ROUTING),
            selection: selectActiveSkills({ platform, style, mode }),
          },
          200,
          cors
        );
      }

      if (path === "/api/script" && request.method === "POST") {
        return await handleScript(request, env, cors);
      }

      if (path === "/api/voice" && request.method === "POST") {
        return await handleVoice(request, env, cors);
      }

      if (path === "/api/render" && request.method === "POST") {
        return await handleRender(request, env, cors);
      }

      if (path === "/api/status" && request.method === "GET") {
        return await handleStatus(urlObj, env, cors);
      }

      return jsonResponse({ error: "Not Found", path }, 404, cors);
    } catch (err) {
      return jsonResponse(
        { error: "Internal Worker Error", message: err?.message || String(err) },
        500,
        cors
      );
    }
  },
};
