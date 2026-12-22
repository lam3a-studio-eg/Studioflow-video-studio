/**
 * StudioFlow AI Video Studio Free v4 — Cloudflare Worker Orchestrator
 * Routes:
 *   GET  /api/health
 *   GET  /api/styles
 *   GET  /api/skills?platform=...&style=...&mode=...
 *   POST /api/script   -> Smart LLM Router (Groq qwen3.8-27b -> gpt-oss-120b -> OpenRouter -> Workers AI)
 *   POST /api/voice    -> Proxy to Arabic Voice Studio (uses env.STUDIO_API_TOKEN)
 *   POST /api/render   -> Dispatch GitHub Actions workflow_dispatch
 *   GET  /api/status   -> Live run/jobs/steps progress + Arabic labels + artifact download_url
 *   GET  /api/download     -> Proxy GitHub Artifact ZIP (302 without Auth header -> Azure Blob)
 *   GET  /api/download-mp4 -> Stream extracted .mp4 directly for Android Chrome/WebView
 */

import { buildSystemPrompt } from "./prompts.js";
import { PLATFORM_ROUTING, STYLE_CATALOG, selectActiveSkills } from "./skills-loader.js";
import { generateWithRouter } from "./llm-router.js";
import { mapRunProgress } from "./status-mapper.js";
import { normalizeLinesTiming, normalizeSceneJson } from "./normalize.js";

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
    "Access-Control-Expose-Headers": "Content-Disposition, Content-Length",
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

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "StudioFlow-Video-Worker/4.0",
  };
}

function sanitizeId(raw) {
  return String(raw || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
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
      : `VIDEO IDEA:\n${String(body.input).trim()}\n\nREQUIRED STRUCTURE: Output AT LEAST ${Math.max(4, Math.round(opts.durationSec / 4.5))} distinct sequential scenes in BOTH script_lines AND scene_json.scenes covering the full ${opts.durationSec}s duration (never return just 1 scene!). Keep scene headlines & narration in natural Arabic and avoid raw English director notes.\n\nMusic Mood/BPM preference: ${body.music_mood || "auto"} / ${body.bpm || "auto"}`;

  const minScenes = opts.durationSec >= 15 ? Math.max(4, Math.floor(opts.durationSec / 6)) : 1;
  const fallbackMeta = {
    platform: opts.platform, style: opts.style, custom_style: opts.customStyle,
    aspect_ratio: opts.aspectRatio, fps: opts.fps, duration_sec: opts.durationSec,
    dialect: opts.dialect, archetype: opts.archetype, brand_preset: opts.brandPreset,
    no_prices_rule: opts.madarNoPrices,
  };
  let bestGenerated = null; let bestResult = null;
  for (const [attempt, maxTokens] of [[0, 4096], [1, 6144], [2, 8192]]) {
    const attemptPrompt = attempt === 0
      ? userPrompt
      : `${userPrompt}\n\nCRITICAL RETRY #${attempt}: Previous output had too few scenes (${bestResult?.scene_json?.scenes?.length || 0}/${minScenes}). Return a SINGLE valid JSON object with AT LEAST ${minScenes} complete scenes in "scenes" covering the full ${opts.durationSec}s (start_sec, end_sec, headline, narration).`;
    const gen = await generateWithRouter(env, systemPrompt, attemptPrompt, { maxTokens });
    const raw = gen.result && typeof gen.result === "object" ? { ...gen.result } : {};
    const normalized = normalizeSceneJson(raw, fallbackMeta);
    raw.scene_json = normalized;
    raw.script_lines = normalizeLinesTiming(
      Array.isArray(raw.script_lines) && raw.script_lines.length >= normalized.scenes.length ? raw.script_lines : normalized.scenes,
      Math.max(3, Math.round(opts.durationSec / Math.max(1, normalized.scenes.length)))
    );
    if (!bestResult || normalized.scenes.length > bestResult.scene_json.scenes.length) { bestGenerated = gen; bestResult = raw; }
    if (normalized.scenes.length >= minScenes) break;
  }
  if ((bestResult?.scene_json?.scenes?.length || 0) === 0) {
    return jsonResponse({ ok: false, error: "الذكاء الاصطناعي رجّع 0 مشاهد بعد 3 محاولات. جرّب إعادة المحاولة أو اختصر الفكرة.", scenes_count: 0, min_required: minScenes }, 502, cors);
  }
  const generated = bestGenerated; const rawResult = bestResult;
  return jsonResponse(
    {
      ok: true,
      provider: generated.provider,
      model: generated.model,
      skills_used: skills.active_skill_ids,
      data: rawResult,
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
        hint: "Set GITHUB_TOKEN and GITHUB_REPO in Cloudflare Worker Settings -> Variables & Secrets.",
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
      ...githubHeaders(env.GITHUB_TOKEN),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ref,
      inputs: {
        job_id: jobId,
        scene_json_b64: toBase64Utf8(JSON.stringify(normalizeSceneJson(body.scene_json, { style: body.style || "kinetic-promo" }))),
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
      progress_percent: 5,
      current_step_ar: "في الانتظار",
      r2_output_url: r2Url,
      actions_url: `https://github.com/${env.GITHUB_REPO}/actions/workflows/${workflowFile}`,
    },
    202,
    cors
  );
}

async function findMatchingRun(env, jobId) {
  const workflowFile = env.GITHUB_WORKFLOW_FILE || "render-video.yml";
  const runsRes = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${workflowFile}/runs?per_page=15`,
    { headers: githubHeaders(env.GITHUB_TOKEN) }
  );
  if (!runsRes.ok) {
    throw new Error(`GitHub runs lookup failed (HTTP ${runsRes.status})`);
  }
  const runsData = await runsRes.json();
  const runs = runsData.workflow_runs || [];
  if (runs.length === 0) return { run: null, runs: [] };

  // Prefer the run whose artifacts or display_title/name match jobId, else newest created after jobId timestamp
  if (jobId) {
    const byText = runs.find(
      (r) =>
        String(r.display_title || "").includes(jobId) ||
        String(r.name || "").includes(jobId)
    );
    if (byText) return { run: byText, runs };

    // Extract timestamp from job_<ms>_<rand> to match the dispatched run accurately
    const tsMatch = /^job_(\d{10,})_/.exec(jobId);
    if (tsMatch) {
      const dispatchedAt = Number(tsMatch[1]);
      // Find closest run created >= dispatchedAt - 10s
      const candidates = runs
        .map((r) => ({ r, diff: new Date(r.created_at).getTime() - dispatchedAt }))
        .filter((x) => x.diff >= -15000 && x.diff <= 300000)
        .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));
      if (candidates.length > 0) return { run: candidates[0].r, runs };
    }

    // Check recent completed runs' artifacts for exact match render-{job_id}
    for (const r of runs.slice(0, 6)) {
      if (r.status === "completed" && r.conclusion === "success") {
        const artRes = await fetch(
          `https://api.github.com/repos/${env.GITHUB_REPO}/actions/runs/${r.id}/artifacts`,
          { headers: githubHeaders(env.GITHUB_TOKEN) }
        );
        if (artRes.ok) {
          const artData = await artRes.json();
          const matched = (artData.artifacts || []).find((a) => a.name === `render-${jobId}`);
          if (matched) return { run: r, runs, matchedArtifact: matched };
        }
      }
    }
  }

  return { run: runs[0], runs };
}

async function handleStatus(urlObj, env, cors) {
  const jobId = sanitizeId(urlObj.searchParams.get("job_id") || "");
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return jsonResponse(
      {
        ok: true,
        job_id: jobId,
        status: "unconfigured",
        conclusion: null,
        progress_percent: 0,
        current_step_ar: "لم يتم ضبط GITHUB_TOKEN أو GITHUB_REPO على الـ Worker",
        steps: [],
      },
      200,
      cors
    );
  }

  const { run, runs, matchedArtifact } = await findMatchingRun(env, jobId);
  if (!run) {
    return jsonResponse(
      {
        ok: true,
        job_id: jobId,
        status: "queued",
        conclusion: null,
        progress_percent: 5,
        current_step_ar: "في انتظار بدء مهمة الريندر على GitHub Actions...",
        steps: [],
        recent_runs: [],
      },
      200,
      cors
    );
  }

  let jobs = [];
  const jobsRes = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/runs/${run.id}/jobs`,
    { headers: githubHeaders(env.GITHUB_TOKEN) }
  );
  if (jobsRes.ok) {
    const jobsData = await jobsRes.json();
    jobs = jobsData.jobs || [];
  }

  const mapped = mapRunProgress(run, jobs);
  let artifactId = matchedArtifact?.id || null;
  let artifactSizeBytes = matchedArtifact?.size_in_bytes || null;
  let downloadUrl = null;
  const workerOrigin = urlObj.origin;

  if (mapped.status === "completed" && mapped.conclusion === "success") {
    if (!artifactId) {
      const artRes = await fetch(
        `https://api.github.com/repos/${env.GITHUB_REPO}/actions/runs/${run.id}/artifacts`,
        { headers: githubHeaders(env.GITHUB_TOKEN) }
      );
      if (artRes.ok) {
        const artData = await artRes.json();
        const arts = artData.artifacts || [];
        const target =
          (jobId && arts.find((a) => a.name === `render-${jobId}`)) ||
          arts.find((a) => a.name.startsWith("render-"));
        if (target && !target.expired) {
          artifactId = target.id;
          artifactSizeBytes = target.size_in_bytes;
        }
      }
    }
    let downloadMp4Url = null;
    if (artifactId) {
      downloadUrl = `${workerOrigin}/api/download?artifact_id=${encodeURIComponent(String(artifactId))}&job_id=${encodeURIComponent(jobId || String(run.id))}`;
      downloadMp4Url = `${workerOrigin}/api/download-mp4?artifact_id=${encodeURIComponent(String(artifactId))}&job_id=${encodeURIComponent(jobId || String(run.id))}`;
    }
  }

  const r2Url =
    jobId && env.R2_PUBLIC_BASE_URL
      ? `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/renders/${jobId}.mp4`
      : null;

  return jsonResponse(
    {
      ok: true,
      job_id: jobId,
      run_id: run.id,
      html_url: run.html_url,
      created_at: run.created_at,
      updated_at: run.updated_at,
      status: mapped.status,
      conclusion: mapped.conclusion,
      progress_percent: mapped.progress_percent,
      current_step_ar: mapped.current_step_ar,
      failed_step_ar: mapped.failed_step_ar,
      error_summary: mapped.error_summary,
      steps: mapped.steps,
      artifact_id: artifactId,
      artifact_size_bytes: artifactSizeBytes,
      download_url: downloadUrl,
      download_mp4_url: typeof downloadMp4Url === 'string' ? downloadMp4Url : (artifactId ? `${workerOrigin}/api/download-mp4?artifact_id=${encodeURIComponent(String(artifactId))}&job_id=${encodeURIComponent(jobId || String(run.id))}` : null),
      r2_output_url: r2Url,
      recent_runs: runs.slice(0, 5).map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status,
        conclusion: r.conclusion,
        created_at: r.created_at,
        html_url: r.html_url,
      })),
    },
    200,
    cors
  );
}

async function handleDownload(urlObj, env, cors) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return jsonResponse({ error: "GITHUB_TOKEN or GITHUB_REPO secret is not configured." }, 503, cors);
  }
  const artifactId = urlObj.searchParams.get("artifact_id") || "";
  if (!/^\d+$/.test(artifactId)) {
    return jsonResponse({ error: "Missing or invalid numeric artifact_id" }, 400, cors);
  }
  const jobId = sanitizeId(urlObj.searchParams.get("job_id") || artifactId);

  // Step 1: Ask GitHub API for artifact zip with redirect: "manual"
  const ghRes = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/artifacts/${artifactId}/zip`,
    {
      method: "GET",
      headers: githubHeaders(env.GITHUB_TOKEN),
      redirect: "manual",
    }
  );

  let fileRes;
  if (ghRes.status === 301 || ghRes.status === 302 || ghRes.status === 303 || ghRes.status === 307) {
    const location = ghRes.headers.get("Location");
    if (!location) {
      return jsonResponse({ error: "GitHub redirect missing Location header" }, 502, cors);
    }
    // Step 2: Fetch signed Azure Blob URL WITHOUT Authorization header
    fileRes = await fetch(location, { method: "GET" });
  } else if (ghRes.ok) {
    fileRes = ghRes;
  } else {
    const errText = await ghRes.text();
    return jsonResponse(
      { error: "Failed to fetch GitHub artifact", status: ghRes.status, detail: errText.slice(0, 300) },
      ghRes.status === 404 ? 404 : 502,
      cors
    );
  }

  if (!fileRes.ok) {
    return jsonResponse({ error: "Upstream blob download failed", status: fileRes.status }, 502, cors);
  }

  const outHeaders = new Headers(cors);
  outHeaders.set("Content-Type", "application/zip");
  outHeaders.set("Content-Disposition", `attachment; filename="studioflow-${jobId}.zip"`);
  const len = fileRes.headers.get("Content-Length");
  if (len) outHeaders.set("Content-Length", len);
  outHeaders.set("Cache-Control", "private, max-age=300");

  return new Response(fileRes.body, {
    status: 200,
    headers: outHeaders,
  });
}


async function fetchArtifactZip(env, artifactId, cors) {
  const ghRes = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/artifacts/${artifactId}/zip`,
    {
      method: "GET",
      headers: githubHeaders(env.GITHUB_TOKEN),
      redirect: "manual",
    }
  );

  let fileRes;
  if (ghRes.status === 301 || ghRes.status === 302 || ghRes.status === 303 || ghRes.status === 307) {
    const location = ghRes.headers.get("Location");
    if (!location) return { error: jsonResponse({ error: "GitHub redirect missing Location header" }, 502, cors) };
    fileRes = await fetch(location, { method: "GET" });
  } else if (ghRes.ok) {
    fileRes = ghRes;
  } else {
    const errText = await ghRes.text();
    return {
      error: jsonResponse(
        { error: "Failed to fetch GitHub artifact", status: ghRes.status, detail: errText.slice(0, 300) },
        ghRes.status === 404 ? 404 : 502,
        cors
      ),
    };
  }
  if (!fileRes.ok) {
    return { error: jsonResponse({ error: "Upstream blob download failed", status: fileRes.status }, 502, cors) };
  }
  return { fileRes };
}

async function extractMp4FromZipBytes(zipBytes) {
  const dv = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const decoder = new TextDecoder("utf-8");
  let offset = 0;
  // Walk Central Directory from end of archive for reliable compressed sizes (even with data descriptors)
  let eocdOffset = -1;
  const searchStart = Math.max(0, zipBytes.byteLength - 65557);
  for (let i = zipBytes.byteLength - 22; i >= searchStart; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Invalid ZIP archive (missing EOCD)");
  const cdCount = dv.getUint16(eocdOffset + 10, true);
  let cdPos = dv.getUint32(eocdOffset + 16, true);

  for (let i = 0; i < cdCount && cdPos + 46 <= zipBytes.byteLength; i++) {
    if (dv.getUint32(cdPos, true) !== 0x02014b50) break;
    const method = dv.getUint16(cdPos + 10, true);
    const compSize = dv.getUint32(cdPos + 20, true);
    const nameLen = dv.getUint16(cdPos + 28, true);
    const extraLen = dv.getUint16(cdPos + 30, true);
    const commentLen = dv.getUint16(cdPos + 32, true);
    const localOffset = dv.getUint32(cdPos + 42, true);
    const name = decoder.decode(zipBytes.subarray(cdPos + 46, cdPos + 46 + nameLen));
    cdPos += 46 + nameLen + extraLen + commentLen;

    if (!name.toLowerCase().endsWith(".mp4")) continue;
    if (localOffset + 30 > zipBytes.byteLength || dv.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error("Corrupted local ZIP header");
    }
    const lNameLen = dv.getUint16(localOffset + 26, true);
    const lExtraLen = dv.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compressed = zipBytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) return compressed;
    if (method === 8) {
      const ds = new DecompressionStream("deflate-raw");
      const stream = new Blob([compressed]).stream().pipeThrough(ds);
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    throw new Error(`Unsupported ZIP compression method: ${method}`);
  }
  return null;
}

async function handleDownloadMp4(urlObj, env, cors) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return jsonResponse({ error: "GITHUB_TOKEN or GITHUB_REPO secret is not configured." }, 503, cors);
  }
  const artifactId = urlObj.searchParams.get("artifact_id") || "";
  if (!/^\d+$/.test(artifactId)) {
    return jsonResponse({ error: "Missing or invalid numeric artifact_id" }, 400, cors);
  }
  const jobId = sanitizeId(urlObj.searchParams.get("job_id") || artifactId);
  const inline = urlObj.searchParams.get("inline") === "1";

  const { fileRes, error } = await fetchArtifactZip(env, artifactId, cors);
  if (error) return error;

  const zipBytes = new Uint8Array(await fileRes.arrayBuffer());
  const mp4Bytes = await extractMp4FromZipBytes(zipBytes);
  if (!mp4Bytes || mp4Bytes.byteLength === 0) {
    return jsonResponse({ error: "No MP4 file found inside artifact ZIP" }, 404, cors);
  }

  const outHeaders = new Headers(cors);
  outHeaders.set("Content-Type", "video/mp4");
  outHeaders.set("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="studioflow-${jobId}.mp4"`);
  outHeaders.set("Content-Length", String(mp4Bytes.byteLength));
  outHeaders.set("Accept-Ranges", "bytes");
  outHeaders.set("Cache-Control", "private, max-age=300");

  return new Response(mp4Bytes, { status: 200, headers: outHeaders });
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
            version: "4.0.0",
            groq_model: env.GROQ_MODEL || "qwen/qwen3.8-27b",
            groq_fallback_model: env.GROQ_FALLBACK_MODEL || "openai/gpt-oss-120b",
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

      if (path === "/api/download" && request.method === "GET") {
        return await handleDownload(urlObj, env, cors);
      }

      if (path === "/api/download-mp4" && request.method === "GET") {
        return await handleDownloadMp4(urlObj, env, cors);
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
