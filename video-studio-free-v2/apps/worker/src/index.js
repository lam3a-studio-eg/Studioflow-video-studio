import { resolveExecutableStack, REGISTRY_RECIPE_COUNTS, normalizePlatformId } from "./skill-runtime.js";
/**
 * StudioFlow AI Video Studio Free v4 — Cloudflare Worker Orchestrator
 * Routes:
 *   GET  /api/health
 *   GET  /api/styles
 *   GET  /api/skills?platform=...&style=...&mode=...
 *   POST /api/script   -> Smart LLM Router (Groq llama-3.3-70b-versatile -> qwen3.8-27b -> OpenRouter -> Workers AI llama-3.3-70b-fp8-fast)
 *   POST /api/voice    -> Proxy to Arabic Voice Studio (uses env.STUDIO_API_TOKEN)
 *   POST /api/render   -> Dispatch GitHub Actions workflow_dispatch
 *   GET  /api/status   -> Live run/jobs/steps progress + Arabic labels + artifact download_url
 *   GET  /api/download     -> Proxy GitHub Artifact ZIP (302 without Auth header -> Azure Blob)
 *   GET  /api/download-mp4 -> Stream extracted .mp4 directly for Android Chrome/WebView
 */

import { buildSystemPrompt, proofreadScriptWithLLM, generateSceneSvgWithLLM } from "./prompts.js";
import { PLATFORM_ROUTING, STYLE_CATALOG, selectActiveSkills } from "./skills-loader.js";
import { generateWithRouter, getGeminiKeysStatus, getGeminiRoleCounts, getGeminiRoleModels } from "./llm-router.js";
import { mapRunProgress } from "./status-mapper.js";
import { normalizeLinesTiming, normalizeSceneJson } from "./normalize.js";
import { planChapters, applySelectiveRevision, parseDeterministicRevision, isPayloadOverDispatchLimit, estimateB64Length, DISPATCH_SAFE_B64_LIMIT } from "./longform.js";
import { recommendedTemperatureFor, buildArabicQaPrompt } from "./script-qa.js";
import { buildDocumentaryOutlinePrompt, buildDocumentaryChapterPrompt, enforceVisualVariety, validateChapterDepth } from "./documentary-rules.js";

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
    "User-Agent": "StudioFlow-Video-Worker/5.1",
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
    platform: normalizePlatformId(body.platform || "instagram_reels", body.aspect_ratio || ""),
    style: String(body.style || "dark-comedy"),
    customStyle: String(body.custom_style || "").slice(0, 600),
    dialect: String(body.dialect || "eg"),
    archetype: String(body.archetype || "comedy"),
    durationSec: Math.min(1800, Math.max(15, Number(body.duration_sec) || 45)),
    aspectRatio: ["9:16", "16:9", "1:1", "4:5"].includes(body.aspect_ratio) ? body.aspect_ratio : "9:16",
    fps: [24, 30, 60].includes(Number(body.fps)) ? Number(body.fps) : 30,
    brandPreset: String(body.brand_preset || "none"),
    customBrand: String(body.custom_brand || "").slice(0, 400),
    // Optional preset only — strictly false unless explicitly enabled
    madarNoPrices: body.brand_preset === "madar" || body.madar_no_prices === true,
    identityDna: (body.identity_dna || body.identity || null),
  };

  const skills = selectActiveSkills(opts);
  const systemPrompt = buildSystemPrompt({ ...opts, selectedSkillRules: skills.rules });
  const userPrompt =
    opts.mode === "script"
      ? `USER SCRIPT (keep exact wording, map to beats + Scene JSON):\n${String(body.input).trim()}`
      : `VIDEO IDEA:\n${String(body.input).trim()}\n\nREQUIRED STRUCTURE: Output AT LEAST ${Math.max(4, Math.round(opts.durationSec / 4.5))} distinct sequential scenes in BOTH script_lines AND scene_json.scenes covering the full ${opts.durationSec}s duration (never return just 1 scene!). Keep scene headlines & narration in natural Arabic and put visual cues in Arabic/short keywords.\n\nMusic Mood/BPM preference: ${body.music_mood || "auto"} / ${body.bpm || "auto"}`;

  const minScenes = opts.durationSec >= 15 ? Math.max(4, Math.floor(opts.durationSec / 6)) : 1;
  const fallbackMeta = {
    platform: opts.platform,
    style: opts.style,
    custom_style: opts.customStyle,
    aspect_ratio: opts.aspectRatio,
    fps: opts.fps,
    duration_sec: opts.durationSec,
    dialect: opts.dialect,
    archetype: opts.archetype,
    brand_preset: opts.brandPreset,
    no_prices_rule: opts.madarNoPrices,
    rhythm: String(body.rhythm || "balanced"),
    secondary_styles: Array.isArray(body.secondary_styles) ? body.secondary_styles : [],
    auto_mix_styles: Boolean(body.auto_mix_styles),
    multi_speaker: Boolean(body.multi_speaker),
    cast: Array.isArray(body.cast) ? body.cast : [],
    cast_preset: body.cast_preset || "",
    guest_archetype: String(body.guest_archetype || "story"),
    music_mood: String(body.music_mood || "documentary_drone"),
    bpm: Number(body.bpm) || 100,
    sfx_intensity: String(body.sfx_intensity || "subtle"),
    identity_dna: body.identity_dna || body.identity || null,
    media_mode: String(body.media_mode || "auto"),
    allow_archival_footage: body.allow_archival_footage !== undefined ? Boolean(body.allow_archival_footage) : true,
    archive_resources: body.archive_resources && typeof body.archive_resources === "object"
      ? {
          enabled: body.archive_resources.enabled !== false,
          include_photos: body.archive_resources.include_photos !== false,
          include_videos: body.archive_resources.include_videos !== false,
        }
      : undefined,
  };

  let bestGenerated = null;
  let bestResult = null;
  const retryTokenBudgets = [4096, 6144, 8192];

  for (let attempt = 0; attempt < retryTokenBudgets.length; attempt++) {
    const attemptPrompt = attempt === 0
      ? userPrompt
      : `${userPrompt}\n\nCRITICAL RETRY #${attempt}: Previous output had too few scenes (${bestResult?.scene_json?.scenes?.length || 0}/${minScenes}). Return a SINGLE valid JSON object containing AT LEAST ${minScenes} complete scenes in "scenes" covering the full ${opts.durationSec}s (each with start_sec, end_sec, headline, narration). No markdown, no commentary.`;

    const gen = await generateWithRouter(env, systemPrompt, attemptPrompt, { maxTokens: retryTokenBudgets[attempt], role: "script" });
    const raw = gen.result && typeof gen.result === "object" ? { ...gen.result } : {};
    // ALWAYS pass the ENTIRE raw object (never only raw.scene_json!) so outer script_lines/beats are never dropped
    const normalized = normalizeSceneJson(raw, fallbackMeta);
    raw.scene_json = normalized;
    raw.script_lines = normalizeLinesTiming(
      Array.isArray(raw.script_lines) && raw.script_lines.length >= normalized.scenes.length
        ? raw.script_lines
        : normalized.scenes,
      Math.max(3, Math.round(opts.durationSec / Math.max(1, normalized.scenes.length)))
    );

    if (!bestResult || normalized.scenes.length > bestResult.scene_json.scenes.length) {
      bestGenerated = gen;
      bestResult = raw;
    }
    if (normalized.scenes.length >= minScenes) break;
  }

  const finalCount = bestResult?.scene_json?.scenes?.length || 0;
  if (finalCount === 0) {
    return jsonResponse(
      {
        ok: false,
        error: "الذكاء الاصطناعي رجّع 0 مشاهد بعد 3 محاولات. جرّب إعادة المحاولة أو اختصر الفكرة.",
        scenes_count: 0,
        min_required: minScenes,
        provider: bestGenerated?.provider || null,
        model: bestGenerated?.model || null,
      },
      502,
      cors
    );
  }

  const generated = bestGenerated;
  const proofread = await proofreadScriptWithLLM(env, bestResult, {
    dialect: opts.dialect,
    style: opts.style,
    routerFn: generateWithRouter,
    deterministicFn: proofreadArabicText,
  });
  const bespokeSvg = await generateSceneSvgWithLLM(env, proofread.result, {
    aspectRatio: opts.aspectRatio,
    style: opts.style,
    activeSkills: skills.active_skill_ids,
    routerFn: generateWithRouter,
    force: body.generate_custom_svg === true,
  });
  const rawResult = bespokeSvg.result;
  return jsonResponse(
    {
      ok: true,
      provider: generated.provider,
      model: generated.model,
      proofread: proofread.proofread_meta,
      custom_svg: bespokeSvg.custom_svg_meta,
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

  const rawRenderDialect = String(body.dialect || body.scene_json?.meta?.dialect || "eg").toLowerCase();
  const normalizedScene = normalizeSceneJson(body.scene_json, { style: body.style || body.scene_json?.meta?.style || "kinetic-promo", dialect: rawRenderDialect === "msa" ? "ms" : rawRenderDialect, archetype: body.archetype || body.voice_archetype || body.scene_json?.meta?.archetype || "teach", guest_archetype: body.guest_archetype || body.scene_json?.meta?.guest_archetype || "story", rhythm: body.rhythm || body.scene_json?.meta?.rhythm || "balanced", music_mood: body.music_mood || body.scene_json?.meta?.music_mood || "tech_pulse", bpm: Number(body.bpm || body.scene_json?.meta?.bpm || 0) || undefined, sfx_intensity: body.sfx_intensity || body.scene_json?.meta?.sfx_intensity || "medium", media_mode: body.media_mode || body.scene_json?.meta?.media_mode || "auto", allow_archival_footage: body.allow_archival_footage !== undefined ? Boolean(body.allow_archival_footage) : undefined, archive_resources: body.archive_resources || body.scene_json?.meta?.archive_resources, identity_dna: body.identity_dna || body.identity || body.scene_json?.meta?.identity_dna || null, cast: Array.isArray(body.cast) ? body.cast : body.scene_json?.meta?.cast, cast_preset: body.cast_preset || body.scene_json?.meta?.cast_preset, platform: body.platform || body.scene_json?.meta?.platform, aspect_ratio: body.aspect_ratio || body.scene_json?.meta?.aspect_ratio });
  const sceneJsonStr = JSON.stringify(normalizedScene);
  let sceneB64 = "";
  let sceneUrl = "";
  const reqOrigin = new URL(request.url).origin;

  if (isPayloadOverDispatchLimit(normalizedScene)) {
    const token = crypto.randomUUID().replace(/-/g, "");
    const payloadKey = `job_payload_${jobId}`;
    const metaPayload = JSON.stringify({ token, scene_json: normalizedScene, created_at: Date.now() });
    if (env.JOB_PAYLOADS && typeof env.JOB_PAYLOADS.put === "function") {
      await env.JOB_PAYLOADS.put(payloadKey, metaPayload, { expirationTtl: 86400 });
      sceneUrl = `${reqOrigin}/api/job-payload/${encodeURIComponent(jobId)}?t=${encodeURIComponent(token)}`;
    } else if (env.JOB_BUCKET && typeof env.JOB_BUCKET.put === "function") {
      await env.JOB_BUCKET.put(`payloads/${payloadKey}.json`, metaPayload, { httpMetadata: { contentType: "application/json" } });
      sceneUrl = `${reqOrigin}/api/job-payload/${encodeURIComponent(jobId)}?t=${encodeURIComponent(token)}`;
    } else {
      return jsonResponse(
        {
          error: `حجم ملف المشاهد (${Math.round(estimateB64Length(normalizedScene) / 1024)} KB) أكبر من حد GitHub Actions (~65 KB). اربط KV namespace باسم JOB_PAYLOADS أو R2 bucket باسم JOB_BUCKET على الـ Worker للوثائقيات الطويلة.`,
          payload_too_large: true,
          b64_size: estimateB64Length(normalizedScene),
          limit: DISPATCH_SAFE_B64_LIMIT,
        },
        413,
        cors
      );
    }
  } else {
    sceneB64 = toBase64Utf8(sceneJsonStr);
  }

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
        scene_json_b64: sceneB64,
        ...(sceneUrl ? { scene_url: sceneUrl } : {}),
        words_json_b64: body.words_json ? toBase64Utf8(JSON.stringify(body.words_json)) : "",
        voice_url: String(body.voice_url || ""),
        style: String(body.style || normalizedScene.meta?.style || "kinetic-promo"),
        dry_run: body.dry_run ? "true" : "false",
      },
    }),
  });

  if (!ghRes.ok) {
    const errText = await ghRes.text();
    return jsonResponse({ error: `GitHub dispatch failed (HTTP ${ghRes.status}): ${errText.slice(0, 220)}`, status: ghRes.status, detail: errText.slice(0, 400) }, 502, cors);
  }

  const r2Url = env.R2_PUBLIC_BASE_URL
    ? `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/renders/${jobId}.mp4`
    : null;

  return jsonResponse(
    {
      ok: true,
      job_id: jobId,
      dispatched_at: new Date().toISOString(),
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

async function findMatchingRun(env, jobId, sinceIso = "") {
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
      const dispatchedAt = sinceIso ? (Date.parse(sinceIso) || Number(tsMatch[1])) : Number(tsMatch[1]);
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

  return { run: null, runs };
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

  const sinceIso = urlObj.searchParams.get("since") || "";
  const { run, runs, matchedArtifact } = await findMatchingRun(env, jobId, sinceIso);
  if (!run) {
    return jsonResponse(
      {
        ok: true,
        job_id: jobId,
        state: "queued",
        status: "queued",
        conclusion: null,
        progress_percent: 6,
        progress_pct: 6,
        matched: false,
        current_step_ar: "جاري تسجيل مهمة الريندر الجديدة على GitHub...",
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


async function handleScriptOutline(request, env, cors) {
  const body = await request.json().catch(() => null);
  if (!body || !body.input || !String(body.input).trim()) {
    return jsonResponse({ error: "Missing required field: input" }, 400, cors);
  }
  const durationSec = Math.min(1800, Math.max(60, Number(body.duration_sec) || 600));
  const chapterPlan = planChapters(durationSec);
  const dialect = String(body.dialect || "ms");
  const style = String(body.style || "documentary");

  const { systemPrompt, userPrompt } = buildDocumentaryOutlinePrompt({
    topic: String(body.input).trim(),
    durationSec,
    chapterCount: chapterPlan.length,
    dialect,
    style,
  });

  const gen = await generateWithRouter(env, systemPrompt, userPrompt, { maxTokens: 4096, role: "script" });
  const raw = gen.result && typeof gen.result === "object" ? gen.result : {};
  const llmChapters = Array.isArray(raw.chapters) ? raw.chapters : [];

  const chapters = chapterPlan.map((slot, idx) => ({
    ...slot,
    title: String(llmChapters[idx]?.title || `الفصل ${idx + 1}`),
    summary: String(llmChapters[idx]?.summary || String(body.input).trim().slice(0, 120)),
    open_loop: String(llmChapters[idx]?.open_loop || ""),
    visual_focus: String(llmChapters[idx]?.visual_focus || "رسوم متحركة ومقارنات"),
  }));

  return jsonResponse(
    {
      ok: true,
      provider: gen.provider,
      model: gen.model,
      title: String(raw.title || String(body.input).trim().slice(0, 60)),
      logline: String(raw.logline || ""),
      duration_sec: durationSec,
      chapters,
    },
    200,
    cors
  );
}

async function handleScriptChapter(request, env, cors) {
  const body = await request.json().catch(() => null);
  if (!body || !body.chapter) {
    return jsonResponse({ error: "Missing required field: chapter" }, 400, cors);
  }
  const ch = body.chapter;
  const chDur = Math.min(240, Math.max(30, Number(ch.target_duration_sec) || 120));
  const dialect = String(body.dialect || "ms");
  const style = String(body.style || "documentary");
  const coveredPoints = Array.isArray(body.covered_points) ? body.covered_points.map(String) : [];
  const openLoops = Array.isArray(body.open_loops) ? body.open_loops.map(String) : [];
  const isFirst = (Number(ch.chapter_index) || 1) === 1;

  let best = null;
  let bestCheck = null;
  let bestGen = null;
  let bestMeta = {};
  let retryNote = "";

  for (const [attempt, maxTokens] of [[0, 4096], [1, 6144], [2, 8192]]) {
    const { systemPrompt, userPrompt } = buildDocumentaryChapterPrompt({
      topic: String(body.topic || ch.title || ""),
      chapter: ch,
      targetDurationSec: chDur,
      dialect,
      style,
      coveredPoints,
      openLoops,
      retryNote,
    });
    const gen = await generateWithRouter(env, systemPrompt, userPrompt, { maxTokens, role: "script" });
    const raw = gen.result && typeof gen.result === "object" ? gen.result : {};
    const norm = normalizeSceneJson(raw, { duration_sec: chDur, style, dialect });
    // Guarantee visual variety across consecutive scenes automatically
    norm.scenes = enforceVisualVariety(norm.scenes);
    const check = validateChapterDepth(norm.scenes, chDur, isFirst);

    if (!bestCheck || check.wordCount > bestCheck.wordCount || (check.ok && !bestCheck.ok)) {
      best = norm;
      bestCheck = check;
      bestGen = gen;
      bestMeta = {
        covered_points: Array.isArray(raw.covered_points) ? raw.covered_points.map(String) : [],
        open_loop_out: String(raw.open_loop_out || ch.open_loop || ""),
      };
    }
    if (check.ok) break;
    retryNote = `Retry #${attempt + 1}: previous chapter failed depth check — ${check.issues.join(" | ")}. Write richer Arabic narration reaching ${check.targetMinWords}-${check.targetMaxWords} words.`;
  }

  if (!best || best.scenes.length === 0) {
    return jsonResponse({ ok: false, error: `تعذر توليد مشاهد الفصل ${ch.chapter_index} بعد 3 محاولات` }, 502, cors);
  }

  return jsonResponse(
    {
      ok: true,
      provider: bestGen?.provider,
      model: bestGen?.model,
      chapter_index: Number(ch.chapter_index) || 1,
      title: String(ch.title || `الفصل ${ch.chapter_index}`),
      scenes: best.scenes,
      covered_points: bestMeta.covered_points,
      open_loop_out: bestMeta.open_loop_out,
      depth_check: bestCheck,
    },
    200,
    cors
  );
}

async function handleRevise(request, env, cors) {
  const body = await request.json().catch(() => null);
  if (!body || !body.scene_json || !body.feedback || !String(body.feedback).trim()) {
    return jsonResponse({ error: "Missing required fields: scene_json, feedback" }, 400, cors);
  }
  const baseScene = normalizeSceneJson(body.scene_json, {});
  const feedback = String(body.feedback).trim().slice(0, 1200);
  const history = Array.isArray(body.chat_history) ? body.chat_history.slice(-6) : [];

  const compactScenes = baseScene.scenes.map((s) => ({
    id: s.id, start_sec: s.start_sec, end_sec: s.end_sec,
    headline: s.headline, on_screen: s.on_screen, narration: s.narration,
    visual_type: s.visual_type, visual_mode: s.visual_mode || s.director?.visual_mode,
    camera_move: s.camera_move || s.director?.camera_move,
    transition_in: s.transition_in || s.director?.transition_in,
    sfx_cues: s.sfx_cues || s.director?.sfx_cues || [],
    music_cue: s.music_cue || s.director?.music_cue,
    emotion: s.emotion || s.director?.voice_direction?.emotion,
    expression: s.expression, speaker: s.speaker,
  }));

  const sysPrompt = `You are a surgical video editor assistant for StudioFlow AI v8.6.
Given a scene_json and user feedback in Arabic or English, modify ONLY the scenes that need fixing. Leave all other scenes untouched (do NOT include untouched scenes in updated_scenes).
You may update: headline, narration, on_screen, visual_type, visual_mode, camera_move, transition_in, sfx_cues (array), music_cue, emotion, expression, speaker, broll_query, duration_sec, plus optional meta_updates ({music_mood, bpm, rhythm, sfx_intensity}).
Return ONLY valid JSON:
{"reply_ar":"رد مختصر بالعربية يوضح ماذا عدّلت","updated_scenes":[{"id":"exact_id","headline":"...","narration":"...","on_screen":"...","visual_type":"clocks|light|formula|bars|comic","visual_mode":"...","camera_move":"...","transition_in":"...","sfx_cues":["boom"],"emotion":"...","duration_sec":5}],"meta_updates":{},"remove_scene_ids":[]}`;

  const usrPrompt = `USER FEEDBACK: ${feedback}
CHAT HISTORY: ${JSON.stringify(history)}
CURRENT SCENES: ${JSON.stringify(compactScenes)}`;

  let gen = { provider: "deterministic-fallback", model: "local-parser", result: {} };
  let raw = {};
  try {
    gen = await generateWithRouter(env, sysPrompt, usrPrompt, { maxTokens: 4096, role: "code" });
    raw = gen.result && typeof gen.result === "object" ? gen.result : {};
  } catch (err) {
    raw = {};
  }
  const hasUpdates = (Array.isArray(raw.updated_scenes) && raw.updated_scenes.length > 0)
    || (Array.isArray(raw.remove_scene_ids) && raw.remove_scene_ids.length > 0)
    || (raw.meta_updates && Object.keys(raw.meta_updates).length > 0);
  if (!hasUpdates) {
    const det = parseDeterministicRevision(baseScene, feedback);
    if (det.updated_scenes.length > 0 || Object.keys(det.meta_updates).length > 0) {
      raw = { ...raw, updated_scenes: det.updated_scenes, meta_updates: det.meta_updates, reply_ar: raw.reply_ar || det.reply_ar };
      gen = { ...gen, provider: `${gen.provider}+deterministic-guard` };
    }
  }
  const revised = applySelectiveRevision(baseScene, raw);

  return jsonResponse(
    {
      ok: true,
      provider: gen.provider,
      model: gen.model,
      reply_ar: String(raw.reply_ar || (revised.changed_scene_ids.length > 0 ? `تم تعديل المشاهد: ${revised.changed_scene_ids.join("، ")}` : "تمت المراجعة ولم يلزم تعديل أي مشهد.")),
      changed_scene_ids: revised.changed_scene_ids,
      scene_json: revised.scene_json,
    },
    200,
    cors
  );
}

async function handleJobPayload(urlObj, env, cors) {
  const match = /^\/api\/job-payload\/([a-zA-Z0-9_-]+)$/.exec(urlObj.pathname);
  if (!match) return jsonResponse({ error: "Invalid job id" }, 400, cors);
  const jobId = match[1];
  const reqToken = urlObj.searchParams.get("t") || "";
  const payloadKey = `job_payload_${jobId}`;

  let rawStr = null;
  if (env.JOB_PAYLOADS && typeof env.JOB_PAYLOADS.get === "function") {
    rawStr = await env.JOB_PAYLOADS.get(payloadKey);
  } else if (env.JOB_BUCKET && typeof env.JOB_BUCKET.get === "function") {
    const obj = await env.JOB_BUCKET.get(`payloads/${payloadKey}.json`);
    if (obj) rawStr = await obj.text();
  }
  if (!rawStr) return jsonResponse({ error: "Payload not found or expired" }, 404, cors);

  const stored = JSON.parse(rawStr);
  if (!reqToken || stored.token !== reqToken) {
    return jsonResponse({ error: "Invalid payload token" }, 403, cors);
  }
  return jsonResponse(stored.scene_json, 200, cors);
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
      if (path === "/api/skills/suggest" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const query = `${body.prompt || body.topic || ""} ${body.custom_style || ""}`.trim();
        const ctx = { style: body.style || "", custom_style: body.custom_style || "", platform: body.platform || "" };
        const localRanked = rankRegistrySkills(query, ctx, 8);
        let finalSkills = localRanked;
        let selector = "local_catalog_ranker";

        if (query.length >= 2) {
          try {
            const sKeys = getGeminiKeysStatus(env);
            if (sKeys.total_distinct > 0 || env.GROQ_API_KEY) {
              const sResp = await generateWithRouter(
                env,
                "Pick the 4-6 best matching skill IDs from the provided real catalog ONLY. Return strictly JSON: {\"ids\":[\"...\"]}. Never invent IDs.",
                `Prompt: ${query}\nStyle: ${ctx.style}\nPlatform: ${ctx.platform}\nCatalog:\n${getCompactRegistryCatalog()}`,
                { maxTokens: 512, temperature: 0.1, role: "skills" }
              );
              const sIds = Array.isArray(sResp?.result?.ids) ? sResp.result.ids.filter((id) => REGISTRY_SKILL_IDS.has(id)) : [];
              if (sIds.length >= 2) {
                finalSkills = sIds.map((id) => ({
                  id,
                  score: 10,
                  source: "idea",
                  hook_target: "visual",
                  category: REGISTRY_SKILL_MAP[id]?.category || "skill",
                  rule_summary: REGISTRY_SKILL_MAP[id]?.summary || "",
                }));
                selector = `${sResp.provider || "llm"}_skills_validated`;
              }
            }
          } catch (_) {
            // Silent fallback to Workers AI / local ranker
          }
        }
        if (selector === "local_catalog_ranker" && env.AI && query.length >= 2) {
          try {
            const sugModel = env.CF_AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
            const aiRes = await env.AI.run(sugModel, {
              messages: [
                { role: "system", content: "Pick the 4-6 best matching skill IDs from the provided real catalog ONLY. Return strictly JSON: {\"ids\":[\"...\"]}. Never invent IDs." },
                { role: "user", content: `Prompt: ${query}\nStyle: ${ctx.style}\nPlatform: ${ctx.platform}\nCatalog:\n${getCompactRegistryCatalog()}` },
              ],
            });
            const txt = String(aiRes?.response || "");
            const m = txt.match(/\{[\s\S]*\}/);
            if (m) {
              const parsed = JSON.parse(m[0]);
              const valid = Array.isArray(parsed.ids) ? parsed.ids.filter((id) => REGISTRY_SKILL_IDS.has(id)) : [];
              if (valid.length >= 2) {
                finalSkills = valid.map((id) => ({
                  id,
                  score: 10,
                  source: "idea",
                  hook_target: "visual",
                  category: REGISTRY_SKILL_MAP[id]?.category || "skill",
                  rule_summary: REGISTRY_SKILL_MAP[id]?.summary || "",
                }));
                selector = "workers_ai_validated";
              }
            }
          } catch (_) {
            // Silent fallback to local full-catalog scoring engine
          }
        }
        return jsonResponse({ ok: true, version: "9.5.3-gemini-role-models", selector, total_catalog: REGISTRY_SKILL_IDS.size, skills: finalSkills }, 200, corsHeaders);
      }
      if (path === "/api/skills/plan" && request.method === "GET") {
        const platform = url.searchParams.get("platform") || "instagram_reels";
        const style = url.searchParams.get("style") || "documentary";
        const aspect_ratio = url.searchParams.get("aspect_ratio") || "";
        const plan = resolveExecutableStack({ platform, style, aspect_ratio });
        return jsonResponse({ ok: true, version: "9.5.3-gemini-role-models", director_skill: "master-director", ...plan }, 200, corsHeaders);
      }
      if (path === "/api/health" && request.method === "GET") {
        return jsonResponse(
          {
            ok: true,
            service: "studioflow-video-worker",
            version: "9.5.3-gemini-role-models",
            primary_llm: getGeminiKeysStatus(env).total_distinct > 0 ? "gemini" : "groq",
            gemini_configured: getGeminiKeysStatus(env).total_distinct > 0,
            gemini_keys: getGeminiKeysStatus(env),
            gemini_role_counts: getGeminiRoleCounts(env),
            gemini_model: env.GEMINI_MODEL || "gemini-4-hydrogen",
            gemini_fallback_model: env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash",
            gemini_role_models: getGeminiRoleModels(env),
            groq_model: env.GROQ_MODEL || "llama-3.3-70b-versatile",
            groq_fallback_model: env.GROQ_FALLBACK_MODEL || "qwen/qwen3.8-27b",
            cf_ai_model: env.CF_AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            proofreader_enabled: true,
            image_gen_enabled: Boolean(env.AI),
            image_gen_model: env.CF_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell",
            image_gen_fallback_model: env.CF_IMAGE_FALLBACK_MODEL || "@cf/stabilityai/stable-diffusion-xl-base-1.0",
            configured: {
              gemini: getGeminiKeysStatus(env).total_distinct > 0,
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

      if (path === "/api/generate-image" && request.method === "POST") {
        return await handleGenerateImage(request, env, cors);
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

      if (path === "/api/script-outline" && request.method === "POST") {
        return await handleScriptOutline(request, env, cors);
      }

      if (path === "/api/script-chapter" && request.method === "POST") {
        return await handleScriptChapter(request, env, cors);
      }

      if (path === "/api/revise" && request.method === "POST") {
        return await handleRevise(request, env, cors);
      }

      if (path.startsWith("/api/job-payload/") && request.method === "GET") {
        return await handleJobPayload(urlObj, env, cors);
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


// === v9.5-stickman-flux: Cloudflare Workers AI Hybrid Storyboard Image Generation ===
const DEFAULT_FLUX_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const DEFAULT_SDXL_MODEL = "@cf/stabilityai/stable-diffusion-xl-base-1.0";
const MAX_IMAGE_PROMPT_CHARS = 1800;
const IMAGE_CACHE_TTL_SEC = 604800; // 7 days

function detectImageMimeFromBase64(b64 = "") {
  const s = String(b64 || "").trim();
  if (s.startsWith("/9j/")) return "image/jpeg";
  if (s.startsWith("iVBOR")) return "image/png";
  if (s.startsWith("UklGR")) return "image/webp";
  if (s.startsWith("R0lGOD")) return "image/gif";
  return "image/jpeg";
}

function detectImageMimeFromBytes(bytes) {
  if (!bytes || bytes.length < 4) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return "image/webp";
  return "image/png";
}

function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
    return Buffer.from(u8).toString("base64");
  }
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function streamToUint8Array(raw) {
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  if (typeof Response !== "undefined" && raw instanceof Response) {
    return new Uint8Array(await raw.arrayBuffer());
  }
  if (typeof raw.getReader === "function") {
    const reader = raw.getReader();
    const parts = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        const u8 = value instanceof Uint8Array ? value : new Uint8Array(value);
        parts.push(u8);
        total += u8.length;
      }
    }
    const merged = new Uint8Array(total);
    let off = 0;
    for (const p of parts) { merged.set(p, off); off += p.length; }
    return merged;
  }
  return null;
}

async function shortPromptHash(str) {
  try {
    if (globalThis.crypto?.subtle?.digest) {
      const data = new TextEncoder().encode(String(str));
      const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest).slice(0, 8)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {}
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function resolveAspectDims(aspect = "9:16") {
  const a = String(aspect || "9:16").trim();
  if (a === "16:9") return { aspect: "16:9", width: 1024, height: 576 };
  if (a === "4:5") return { aspect: "4:5", width: 768, height: 960 };
  if (a === "1:1") return { aspect: "1:1", width: 768, height: 768 };
  return { aspect: "9:16", width: 576, height: 1024 };
}

function extractImageFromAiResult(aiRes) {
  if (!aiRes) return null;
  if (typeof aiRes === "object" && typeof aiRes.image === "string" && aiRes.image.trim().length > 16) {
    const cleanB64 = aiRes.image.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/i, "").trim();
    const mime = detectImageMimeFromBase64(cleanB64);
    return { mime, base64: cleanB64, data_url: `data:${mime};base64,${cleanB64}` };
  }
  return null;
}

export async function generateStoryboardImage(env, prompt, opts = {}) {
  const rawPrompt = String(prompt || "").trim();
  if (!rawPrompt) {
    return { ok: false, reason: "missing_prompt", fallback: "custom_svg" };
  }
  const cleanPrompt = rawPrompt.slice(0, MAX_IMAGE_PROMPT_CHARS);
  const dims = resolveAspectDims(opts.aspect || opts.aspect_ratio || "9:16");
  const negativePrompt = String(
    opts.negative_prompt ||
      "text, letters, Arabic words, English words, watermark, logo, UI frame, speech bubble text, photo-realistic, blurry, cropped head"
  ).slice(0, 600);

  const hash = await shortPromptHash(`${dims.aspect}|${cleanPrompt}`);
  const cacheKey = `imgcache:v95:${hash}`;

  // 1. Optional KV cache read (saves free-tier Neurons on re-renders)
  if (!opts.bypassCache && env?.JOB_PAYLOADS && typeof env.JOB_PAYLOADS.get === "function") {
    try {
      const cachedRaw = await env.JOB_PAYLOADS.get(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.ok && cached.data_url) {
          return { ...cached, cached: true, cache_key: cacheKey };
        }
      }
    } catch {}
  }

  if (!env?.AI || typeof env.AI.run !== "function") {
    return {
      ok: false,
      reason: "ai_binding_missing",
      fallback: "custom_svg",
      aspect: dims.aspect,
    };
  }

  const primaryModel = env.CF_IMAGE_MODEL || DEFAULT_FLUX_MODEL;
  const fallbackModel = env.CF_IMAGE_FALLBACK_MODEL || DEFAULT_SDXL_MODEL;
  const errors = [];

  // 2. Primary: Flux-1-schnell (Cloudflare returns JSON { image: "<base64>" })
  try {
    const fluxRes = await env.AI.run(primaryModel, {
      prompt: cleanPrompt,
      num_steps: Math.max(1, Math.min(8, Number(opts.num_steps || 4))),
    });
    let extracted = extractImageFromAiResult(fluxRes);
    if (!extracted) {
      const bytes = await streamToUint8Array(fluxRes);
      if (bytes && bytes.length > 32) {
        const mime = detectImageMimeFromBytes(bytes);
        const b64 = bytesToBase64(bytes);
        extracted = { mime, base64: b64, data_url: `data:${mime};base64,${b64}` };
      }
    }
    if (extracted) {
      const payload = {
        ok: true,
        model: primaryModel,
        mime: extracted.mime,
        data_url: extracted.data_url,
        aspect: dims.aspect,
        width: dims.width,
        height: dims.height,
        cached: false,
        cache_key: cacheKey,
      };
      if (env?.JOB_PAYLOADS && typeof env.JOB_PAYLOADS.put === "function") {
        try {
          await env.JOB_PAYLOADS.put(cacheKey, JSON.stringify(payload), { expirationTtl: IMAGE_CACHE_TTL_SEC });
        } catch {}
      }
      return payload;
    }
    errors.push("flux_empty_output");
  } catch (err) {
    errors.push(`flux_error:${String(err?.message || err).slice(0, 140)}`);
  }

  // 3. Fallback: SDXL Base 1.0 (returns raw binary bytes or stream)
  try {
    const sdxlRes = await env.AI.run(fallbackModel, {
      prompt: cleanPrompt,
      negative_prompt: negativePrompt,
      width: dims.width,
      height: dims.height,
    });
    let extracted = extractImageFromAiResult(sdxlRes);
    if (!extracted) {
      const bytes = await streamToUint8Array(sdxlRes);
      if (bytes && bytes.length > 32) {
        const mime = detectImageMimeFromBytes(bytes);
        const b64 = bytesToBase64(bytes);
        extracted = { mime, base64: b64, data_url: `data:${mime};base64,${b64}` };
      }
    }
    if (extracted) {
      const payload = {
        ok: true,
        model: fallbackModel,
        mime: extracted.mime,
        data_url: extracted.data_url,
        aspect: dims.aspect,
        width: dims.width,
        height: dims.height,
        cached: false,
        cache_key: cacheKey,
      };
      if (env?.JOB_PAYLOADS && typeof env.JOB_PAYLOADS.put === "function") {
        try {
          await env.JOB_PAYLOADS.put(cacheKey, JSON.stringify(payload), { expirationTtl: IMAGE_CACHE_TTL_SEC });
        } catch {}
      }
      return payload;
    }
    errors.push("sdxl_empty_output");
  } catch (err) {
    errors.push(`sdxl_error:${String(err?.message || err).slice(0, 140)}`);
  }

  // 4. Graceful quota/error fallback — NEVER crash the pipeline
  return {
    ok: false,
    reason: "quota_or_error",
    fallback: "custom_svg",
    aspect: dims.aspect,
    errors,
  };
}

async function handleGenerateImage(request, env, cors) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, reason: "invalid_json", fallback: "custom_svg" }, 400, cors);
  }
  const prompt = String(body?.prompt || "").trim();
  if (!prompt) {
    return jsonResponse({ ok: false, reason: "missing_prompt", fallback: "custom_svg" }, 400, cors);
  }
  const res = await generateStoryboardImage(env, prompt, {
    aspect: body?.aspect || body?.aspect_ratio || "9:16",
    negative_prompt: body?.negative_prompt,
    num_steps: body?.num_steps,
    bypassCache: Boolean(body?.bypass_cache),
  });
  return jsonResponse(res, 200, cors);
}
