/**
 * StudioFlow AI v5.1 — Arabic Script Quality, Deduplication & Proofread QA Pass.
 * Eliminates:
 *   - Hallucinated/nonsensical metaphors (e.g. "تخيل إنك واقف في التيتانيوم وتاكل أكل")
 *   - Pronoun/gender/verb agreement typos (e.g. "هلاقي" vs "هتلاقي")
 *   - Verbatim or near-duplicate scenes (e.g. first scene repeated as last scene)
 */

export function recommendedTemperatureFor(style = "kinetic-promo", mode = "idea") {
  const s = String(style || "").toLowerCase();
  if (mode === "script") return 0.25;
  if (s.includes("comedy") || s.includes("stickman")) return 0.55;
  // Factual / science / explainer / documentary / data -> low temperature eliminates nonsense!
  return 0.38;
}

export function normalizeArabicForMatch(text = "") {
  return String(text || "")
    .replace(/[\u064B-\u065F\u0670]/g, "") // strip tashkeel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function jaccardSimilarity(a = "", b = "") {
  const sa = new Set(normalizeArabicForMatch(a).split(" ").filter((w) => w.length >= 2));
  const sb = new Set(normalizeArabicForMatch(b).split(" ").filter((w) => w.length >= 2));
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter++;
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Drops verbatim or near-duplicate scenes (similarity >= threshold), including identical first & last scenes.
 */
export function deduplicateScenes(scenes = [], threshold = 0.85) {
  const kept = [];
  const dropped = [];
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const sig = normalizeArabicForMatch(s?.narration || s?.text || s?.headline || "");
    if (!sig) {
      dropped.push({ index: i, reason: "empty" });
      continue;
    }
    const isDup = kept.some((prev) => {
      const pSig = normalizeArabicForMatch(prev?.narration || prev?.text || prev?.headline || "");
      return pSig === sig || jaccardSimilarity(pSig, sig) >= threshold;
    });
    if (isDup) {
      dropped.push({ index: i, id: s?.id, reason: "duplicate", preview: sig.slice(0, 48) });
      continue;
    }
    kept.push(s);
  }
  return { scenes: kept, dropped, duplicateCount: dropped.length };
}

/**
 * Builds the fast second-pass Arabic Proofread & Logic QA prompt.
 */
export function buildArabicQaPrompt({ scenes = [], dialect = "eg", style = "kinetic-promo", topic = "" }) {
  const compact = scenes.map((s) => ({
    id: s.id,
    headline: s.headline,
    narration: s.narration,
    visual_type: s.visual_type,
  }));

  const systemPrompt = `You are a senior Arabic script editor & science/fact proofreader.
Review the JSON scenes and FIX ONLY real quality issues:
1. Replace any nonsensical metaphors, broken literal translations, or illogical phrases (e.g. "واقف في التيتانيوم وتاكل أكل", "الوقت بيزود معاك", "ماسك ضوء") with crisp, natural, accurate Arabic metaphors.
2. Fix pronoun, gender, and verb agreement typos (e.g. second-person consistency: "لو رجعت هتلاقي الأرض..." NOT "هلاقي").
3. Ensure natural spoken Arabic matching dialect "${dialect}" with zero filler, zero generic greetings, and zero repeated scenes.
4. Keep every scene distinct and keep ALL text in clean Arabic (zero raw English director notes).
Return ONLY valid JSON:
{"qa_fixes":["ملخص قصير للتصحيحات"],"scenes":[{"id":"...","headline":"...","narration":"...","visual_type":"..."}]}`;

  const userPrompt = `TOPIC: ${topic}
STYLE: ${style} | DIALECT: ${dialect}
SCENES TO PROOFREAD & POLISH:
${JSON.stringify(compact)}`;

  return { systemPrompt, userPrompt };
}
