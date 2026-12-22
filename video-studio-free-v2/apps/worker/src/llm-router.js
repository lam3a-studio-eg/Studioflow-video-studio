/**
 * Smart Free-Tier LLM Router:
 *   1. Groq (primary, fastest free tier)
 *   2. OpenRouter (:free models fallback)
 *   3. Cloudflare Workers AI (edge free-tier fallback)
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

function parseModelJson(raw) {
  if (!raw || typeof raw !== "string") throw new Error("Empty model response");
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(cleaned);
}

async function callGroq(env, systemPrompt, userPrompt) {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY not configured");
  const model = env.GROQ_MODEL || "llama-3.3-70b-versatile";
  const data = await fetchJsonWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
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

async function callOpenRouter(env, systemPrompt, userPrompt) {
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
      temperature: 0.7,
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

export async function generateWithRouter(env, systemPrompt, userPrompt) {
  const errors = [];
  for (const [name, fn] of [
    ["groq", callGroq],
    ["openrouter", callOpenRouter],
    ["workers-ai", callWorkersAI],
  ]) {
    try {
      return await fn(env, systemPrompt, userPrompt);
    } catch (err) {
      errors.push(`${name}: ${err.message}`);
    }
  }
  const error = new Error(`All free-tier LLM providers failed: ${errors.join(" | ")}`);
  error.attempts = errors;
  throw error;
}
