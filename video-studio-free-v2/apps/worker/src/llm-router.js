/**
 * Smart Free-Tier LLM Router (v9.5.3-gemini-role-models):
 *   0. Google AI Studio Gemini per-role (script/code/skills/default: gemini-4-hydrogen -> gemini-3.8-flash; proofread: gemini-3.8-flash -> gemini-3.5-flash-lite; header x-goog-api-key)
 *   1. Groq primary (default: llama-3.3-70b-versatile)
 *   2. Groq fallback (default: qwen/qwen3.8-27b)
 *   3. OpenRouter (:free models fallback: meta-llama/llama-3.3-70b-instruct:free)
 *   4. Cloudflare Workers AI primary (default: @cf/meta/llama-3.3-70b-instruct-fp8-fast)
 *   5. Cloudflare Workers AI fallback (default: @cf/meta/llama-3.1-8b-instruct)
 *
 * Hardened JSON extraction:
 *   - Strips <think>...</think> blocks & markdown code fences
 *   - Recovers complete scene objects from truncated JSON arrays (e.g. cut-off 3rd scene)
 *   - Sets generous max_tokens (default 4096, configurable via options.maxTokens)
 */

async function fetchJsonWithTimeout(url, options, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

export function extractCompleteObjects(arrayBody) {
  const objs = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < arrayBody.length; i++) {
    const ch = arrayBody[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          objs.push(JSON.parse(arrayBody.slice(start, i + 1)));
        } catch {}
        start = -1;
      }
    }
  }
  return objs;
}

export function parseModelJson(raw) {
  if (!raw || typeof raw !== "string") throw new Error("Empty model response");
  let cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Direct parse first
  try {
    return JSON.parse(cleaned);
  } catch {}

  // Try extracting outermost { ... }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    } catch {}
  }

  // Truncated JSON recovery: extract all complete objects inside scenes/script_lines/beats arrays
  for (const key of ["scenes", "script_lines", "beats", "script", "segments", "shots"]) {
    const m = new RegExp(`"${key}"\\s*:\\s*\\[`).exec(cleaned);
    if (m) {
      const recovered = extractCompleteObjects(cleaned.slice(m.index + m[0].length));
      if (recovered.length > 0) {
        const titleMatch = /"title"\s*:\s*"([^"]+)"/.exec(cleaned);
        return {
          title: titleMatch ? titleMatch[1] : "StudioFlow Video",
          scenes: recovered,
          recovered_from_truncation: true,
        };
      }
    }
  }

  throw new Error("Could not parse valid JSON from model response");
}

const GEMINI_VALID_ROLES = Object.freeze(["script", "proofread", "code", "skills"]);
const GEMINI_KEY_COOLDOWNS = new Map(); // in-memory per-isolate cooldown (keyHash -> expiresAtMs)
const GEMINI_COOLDOWN_MS = 60_000;

function parseKeyList(raw) {
  if (typeof raw !== "string") return [];
  return raw
    .split(/[,;\n\r\s]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
}

function quickKeyTag(role, key) {
  // Never store raw key in Map; lightweight non-reversible tag for isolate cooldown
  let h = 2166136261;
  const s = `${role}|${key}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${role}:${(h >>> 0).toString(16)}`;
}

function readRoleKeys(env = {}, role = "default") {
  const seen = new Set();
  const keys = [];
  const push = (k) => {
    const clean = typeof k === "string" ? k.trim() : "";
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    keys.push(clean);
  };

  if (role === "default") {
    for (const k of parseKeyList(env?.GEMINI_KEYS_DEFAULT)) push(k);
    for (const k of parseKeyList(env?.GEMINI_API_KEY)) push(k);
    for (let n = 1; n <= 10; n++) {
      for (const k of parseKeyList(env?.[`GEMINI_API_KEY_${n}`])) push(k);
    }
    return keys;
  }

  const upper = String(role || "").toUpperCase();
  for (const k of parseKeyList(env?.[`GEMINI_KEYS_${upper}`])) push(k);
  for (const k of parseKeyList(env?.[`GEMINI_KEY_${upper}`])) push(k);
  for (let n = 1; n <= 10; n++) push(env?.[`GEMINI_KEY_${upper}_${n}`]);
  return keys;
}

export function getGeminiRoleCounts(env = {}) {
  const scriptKeys = readRoleKeys(env, "script");
  const proofreadKeys = readRoleKeys(env, "proofread");
  const codeKeys = readRoleKeys(env, "code");
  const skillsKeys = readRoleKeys(env, "skills");
  const defaultKeys = readRoleKeys(env, "default");
  const allDistinct = new Set([...scriptKeys, ...proofreadKeys, ...codeKeys, ...skillsKeys, ...defaultKeys]).size;
  return {
    script: scriptKeys.length,
    proofread: proofreadKeys.length,
    code: codeKeys.length,
    skills: skillsKeys.length,
    default: defaultKeys.length,
    total_distinct: allDistinct,
  };
}

export function getGeminiKeysStatus(env = {}) {
  const c = getGeminiRoleCounts(env);
  return {
    default: c.default > 0,
    script: c.script > 0,
    proofread: c.proofread > 0,
    code: c.code > 0,
    skills: c.skills > 0,
    total_distinct: c.total_distinct,
  };
}

/**
 * STRICT ROLE ISOLATION:
 * - Reads ONLY the requested role's own keys (`GEMINI_KEYS_<ROLE>`, `GEMINI_KEY_<ROLE>`, `GEMINI_KEY_<ROLE>_1..10`).
 * - Falls back to `GEMINI_API_KEY` ONLY when that role has 0 dedicated keys configured.
 * - NEVER borrows keys from any other role!
 */
export function resolveGeminiKeyPool(env = {}, role = "default") {
  const cleanRole = GEMINI_VALID_ROLES.includes(role) ? role : "default";
  let keys = readRoleKeys(env, cleanRole);
  let effectiveRole = cleanRole;

  if (keys.length === 0 && cleanRole !== "default") {
    keys = readRoleKeys(env, "default");
    effectiveRole = "default";
  }

  const now = Date.now();
  const active = [];
  const cooling = [];
  for (let idx = 0; idx < keys.length; idx++) {
    const key = keys[idx];
    const tag = quickKeyTag(effectiveRole, key);
    const exp = GEMINI_KEY_COOLDOWNS.get(tag) || 0;
    const entry = { role: effectiveRole, key, slot: idx + 1, tag };
    if (exp > now) cooling.push(entry);
    else active.push(entry);
  }
  // Prefer non-cooled keys first; keep cooled keys at the back only if needed as last resort within same role
  return [...active, ...cooling];
}

export function markGeminiKeyCooldown(role, key, ms = GEMINI_COOLDOWN_MS) {
  if (!key) return;
  GEMINI_KEY_COOLDOWNS.set(quickKeyTag(role, key), Date.now() + ms);
}

export function clearGeminiKeyCooldowns() {
  GEMINI_KEY_COOLDOWNS.clear();
}

export const GEMINI_ROLE_DEFAULT_MODELS = Object.freeze({
  script: Object.freeze({ primary: "gemini-4-hydrogen", fallback: "gemini-3.8-flash" }),
  code: Object.freeze({ primary: "gemini-4-hydrogen", fallback: "gemini-3.8-flash" }),
  skills: Object.freeze({ primary: "gemini-4-hydrogen", fallback: "gemini-3.8-flash" }),
  proofread: Object.freeze({ primary: "gemini-3.8-flash", fallback: "gemini-3.5-flash-lite" }),
  default: Object.freeze({ primary: "gemini-4-hydrogen", fallback: "gemini-3.8-flash" }),
});

export function resolveGeminiRoleModels(env = {}, role = "default") {
  const cleanRole = GEMINI_VALID_ROLES.includes(role) ? role : "default";
  const upper = cleanRole.toUpperCase();
  const defaults = GEMINI_ROLE_DEFAULT_MODELS[cleanRole] || GEMINI_ROLE_DEFAULT_MODELS.default;
  const primary = String(
    env?.[`GEMINI_MODEL_${upper}`] ||
    (cleanRole === "proofread" ? defaults.primary : (env?.GEMINI_MODEL || defaults.primary))
  ).trim();
  const fallback = String(
    env?.[`GEMINI_FALLBACK_MODEL_${upper}`] ||
    (cleanRole === "proofread" ? defaults.fallback : (env?.GEMINI_FALLBACK_MODEL || defaults.fallback))
  ).trim();
  return { primary: primary || defaults.primary, fallback: fallback || defaults.fallback };
}

export function getGeminiRoleModels(env = {}) {
  return {
    script: resolveGeminiRoleModels(env, "script").primary,
    code: resolveGeminiRoleModels(env, "code").primary,
    skills: resolveGeminiRoleModels(env, "skills").primary,
    proofread: resolveGeminiRoleModels(env, "proofread").primary,
    default: resolveGeminiRoleModels(env, "default").primary,
  };
}

function isHydrogenModel(modelName = "") {
  return /gemini-4-hydrogen/i.test(String(modelName || ""));
}

async function callGeminiModel(env, model, systemPrompt, userPrompt, maxTokens = 4096, temperature = 0.42, apiKey = "", keyRole = "default") {
  const key = (apiKey || env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY not configured");
  const resolvedModelName = String(model || "gemini-4-hydrogen").trim();
  const safeModel = encodeURIComponent(resolvedModelName);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent`;
  const generationConfig = {
    maxOutputTokens: maxTokens,
    responseMimeType: "application/json",
  };
  if (!isHydrogenModel(resolvedModelName)) {
    generationConfig.temperature = temperature;
  }
  const data = await fetchJsonWithTimeout(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: String(systemPrompt || "") }] },
      contents: [{ role: "user", parts: [{ text: String(userPrompt || "") }] }],
      generationConfig,
    }),
  });
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const content = parts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("").trim();
  return { provider: "gemini", model, key_role: keyRole, result: parseModelJson(content) };
}

async function callGroqModel(env, model, systemPrompt, userPrompt, maxTokens = 4096, temperature = 0.42) {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY not configured");
  const data = await fetchJsonWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  const content = data?.choices?.[0]?.message?.content;
  return { provider: "groq", model, result: parseModelJson(content) };
}

async function callOpenRouter(env, systemPrompt, userPrompt, maxTokens = 4096, temperature = 0.42) {
  if (!env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY not configured");
  const model = env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";
  const data = await fetchJsonWithTimeout("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://studioflow-video-studio.pages.dev",
      "X-Title": "StudioFlow AI Video Studio",
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  const content = data?.choices?.[0]?.message?.content;
  return { provider: "openrouter", model, result: parseModelJson(content) };
}

async function callWorkersAI(env, systemPrompt, userPrompt) {
  if (!env.AI) throw new Error("Cloudflare Workers AI binding (env.AI) not available");
  const primaryModel = env.CF_AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const fallbackModel = env.CF_AI_FALLBACK_MODEL || "@cf/meta/llama-3.1-8b-instruct";
  const candidates = primaryModel !== fallbackModel ? [primaryModel, fallbackModel] : [primaryModel];
  let lastErr;
  for (const model of candidates) {
    try {
      const data = await env.AI.run(model, {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });
      const content = data?.response;
      return { provider: "cloudflare-workers-ai", model, result: parseModelJson(content) };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Workers AI failed");
}

export async function generateWithRouter(env, systemPrompt, userPrompt, options = {}) {
  const maxTokens = Number(options.maxTokens) || 4096;
  const temperature = Number.isFinite(Number(options.temperature)) ? Number(options.temperature) : 0.42;
  const role = String(options.role || "default").trim().toLowerCase();
  const { primary: geminiPrimary, fallback: geminiFallback } = resolveGeminiRoleModels(env, role);
  const geminiPool = resolveGeminiKeyPool(env, role);
  const geminiAttempts = [];
  const wrapGeminiAttempt = (entry, modelName) => async () => {
    try {
      return await callGeminiModel(env, modelName, systemPrompt, userPrompt, maxTokens, temperature, entry.key, entry.role);
    } catch (err) {
      const msg = String(err?.message || "");
      if (/HTTP\s*(429|500|503)|quota|rate\s*limit|resource_exhausted/i.test(msg)) {
        markGeminiKeyCooldown(entry.role, entry.key);
      }
      throw err;
    }
  };
  for (const entry of geminiPool) {
    geminiAttempts.push([`gemini:${entry.role}#${entry.slot}:primary`, wrapGeminiAttempt(entry, geminiPrimary)]);
  }
  if (geminiFallback !== geminiPrimary && geminiPool.length > 0) {
    for (const entry of geminiPool) {
      geminiAttempts.push([`gemini:${entry.role}#${entry.slot}:fallback`, wrapGeminiAttempt(entry, geminiFallback)]);
    }
  }
  const groqPrimary = env.GROQ_MODEL || "llama-3.3-70b-versatile";
  const groqFallback = env.GROQ_FALLBACK_MODEL || "qwen/qwen3.8-27b";
  const attempts = [
    ...geminiAttempts,
    ["groq-primary", () => callGroqModel(env, groqPrimary, systemPrompt, userPrompt, maxTokens, temperature)],
    ...(groqFallback !== groqPrimary
      ? [["groq-fallback", () => callGroqModel(env, groqFallback, systemPrompt, userPrompt, maxTokens, temperature)]]
      : []),
    ["openrouter", () => callOpenRouter(env, systemPrompt, userPrompt, maxTokens, temperature)],
    ["workers-ai", () => callWorkersAI(env, systemPrompt, userPrompt)],
  ];

  const errors = [];
  for (const [name, fn] of attempts) {
    try {
      return await fn();
    } catch (err) {
      errors.push(`${name}: ${err.message}`);
    }
  }
  const error = new Error(`All free-tier LLM providers failed: ${errors.join(" | ")}`);
  error.attempts = errors;
  throw error;
}
