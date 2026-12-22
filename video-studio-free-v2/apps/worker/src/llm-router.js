/**
 * Smart Free-Tier LLM Router (v4.2):
 *   1. Groq primary (default: qwen/qwen3.8-27b)
 *   2. Groq fallback (default: openai/gpt-oss-120b)
 *   3. OpenRouter (:free models fallback)
 *   4. Cloudflare Workers AI (edge free-tier fallback)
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
      temperature: 0.65,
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
      temperature: 0.65,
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
  const model = "@cf/meta/llama-3.1-8b-instruct";
  const data = await env.AI.run(model, {
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });
  const content = data?.response;
  return { provider: "cloudflare-workers-ai", model, result: parseModelJson(content) };
}

export async function generateWithRouter(env, systemPrompt, userPrompt, options = {}) {
  const maxTokens = Number(options.maxTokens) || 4096;
  const temperature = Number.isFinite(Number(options.temperature)) ? Number(options.temperature) : 0.42;
  const groqPrimary = env.GROQ_MODEL || "qwen/qwen3.8-27b";
  const groqFallback = env.GROQ_FALLBACK_MODEL || "openai/gpt-oss-120b";
  const attempts = [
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
