/**
 * StudioFlow AI v5 — High-Retention Long-Form Documentary Scriptwriting Rules.
 * Used by BOTH /api/script-outline and /api/script-chapter in apps/worker/src/index.js.
 *
 * Targets ~240-300 Arabic words per 2-minute chapter:
 *   - 10m (5 chapters): ~1,300-1,500 words
 *   - 15m (8 chapters): ~2,000+ words
 *   - 20m (10 chapters): ~2,600-3,000 words
 */

const VISUAL_CYCLE = ["clocks", "light", "formula", "bars", "comic"];

const BANNED_GENERIC_INTROS = [
  "أهلاً بكم في فيديو اليوم",
  "اهلا بكم في فيديو اليوم",
  "مرحباً بكم في فيديو اليوم",
  "مرحبا بكم في هذا الفيديو",
  "في هذا الفيديو سنتحدث",
  "في فيديو النهاردة هنتكلم عن",
];

export function countArabicWords(text = "") {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && /[\u0600-\u06FFa-zA-Z0-9]/.test(tok)).length;
}

export function targetWordsForChapter(targetDurationSec = 120) {
  const mins = Math.max(0.5, Number(targetDurationSec) / 60);
  return {
    min: Math.round(mins * 120),   // 240 words for 2m
    ideal: Math.round(mins * 140), // 280 words for 2m
    max: Math.round(mins * 155),   // 310 words for 2m
  };
}

export function enforceVisualVariety(scenes = []) {
  let prev = null;
  return scenes.map((s, idx) => {
    let vt = String(s?.visual_type || "").toLowerCase().trim();
    if (!VISUAL_CYCLE.includes(vt) || vt === prev) {
      vt = VISUAL_CYCLE.find((c) => c !== prev && c !== VISUAL_CYCLE[(idx + 4) % VISUAL_CYCLE.length]) || VISUAL_CYCLE[idx % VISUAL_CYCLE.length];
      if (vt === prev) vt = VISUAL_CYCLE[(VISUAL_CYCLE.indexOf(prev) + 1) % VISUAL_CYCLE.length];
    }
    prev = vt;
    return { ...s, visual_type: vt };
  });
}

export function validateChapterDepth(scenes = [], targetDurationSec = 120, isFirstChapter = false) {
  const list = Array.isArray(scenes) ? scenes : [];
  const minScenes = Math.max(5, Math.min(18, Math.round(targetDurationSec / 14)));
  const targets = targetWordsForChapter(targetDurationSec);
  // Strict floor at 75% of target density so thin summaries get retried!
  const minAcceptedWords = Math.round(targets.min * 0.75);

  const combinedText = list.map((s) => `${s?.narration || ""} ${s?.headline || ""}`).join(" ");
  const wordCount = countArabicWords(combinedText);
  const issues = [];

  if (list.length < minScenes) {
    issues.push(`عدد المشاهد قليل (${list.length} < ${minScenes})`);
  }
  if (wordCount < minAcceptedWords) {
    issues.push(`الكثافة الكلامية قليلة (${wordCount} كلمة < الحد الأدنى ${minAcceptedWords} لهدف ${targets.min}-${targets.max})`);
  }
  if (isFirstChapter && list.length > 0) {
    const opening = `${list[0]?.narration || ""} ${list[0]?.headline || ""}`;
    for (const phrase of BANNED_GENERIC_INTROS) {
      if (opening.includes(phrase)) {
        issues.push(`افتتاحية تقليدية ممنوعة: "${phrase}"`);
        break;
      }
    }
  }
  for (let i = 1; i < list.length; i++) {
    if (list[i]?.visual_type && list[i].visual_type === list[i - 1]?.visual_type) {
      issues.push(`تكرار نوع الرسم visual_type (${list[i].visual_type}) بين مشهدين متتاليين`);
      break;
    }
  }

  return {
    ok: issues.length === 0,
    sceneCount: list.length,
    minScenes,
    wordCount,
    targetMinWords: targets.min,
    targetMaxWords: targets.max,
    minAcceptedWords,
    issues,
  };
}

export function buildDocumentaryOutlinePrompt({ topic, durationSec, chapterCount, dialect, style }) {
  const perCh = Math.round(durationSec / chapterCount);
  const targets = targetWordsForChapter(perCh);
  const systemPrompt = `You are an elite Arabic documentary showrunner specializing in high-retention long-form storytelling (Veritasium / Vox / Al Jazeera Documentary pacing).
Return ONLY valid JSON (no markdown fences, no commentary):
{"title":"عنوان وثائقي مشوّق بالعربية","logline":"وعد الحلقة ولماذا تهم المشاهد","chapters":[{"chapter_index":1,"title":"عنوان الفصل","summary":"الأفكار والأحداث الجديدة فقط بدون تكرار","open_loop":"السؤال المعلّق في نهاية الفصل لجذب المشاهد للفصل التالي","visual_focus":"تنويع بصري بالعربية"}]}`;

  const userPrompt = `DOCUMENTARY TOPIC: ${topic}
TOTAL DURATION: ${durationSec}s (${Math.round(durationSec / 60)} min)
EXACTLY ${chapterCount} chapters (~${perCh}s / ~${targets.min}-${targets.max} Arabic words each).
DIALECT: ${dialect} | STYLE: ${style}
RETENTION RULES:
- Chapter 1 MUST open with a gripping Cold-Open Hook (paradox, mystery, or dramatic fact) — NEVER "أهلاً بكم في فيديو اليوم".
- Every chapter must introduce NEW value/escalation (zero repetition) and end with a curiosity bridge (open_loop) into the next chapter.
- Alternate storytelling, shocking stats/comparisons, concrete analogies, and optional short quote/dialogue beats.
- Keep ALL text in crisp natural Arabic (zero raw English director notes).`;

  return { systemPrompt, userPrompt };
}

export function buildDocumentaryChapterPrompt({
  topic,
  chapter,
  targetDurationSec,
  dialect,
  style,
  coveredPoints = [],
  openLoops = [],
  retryNote = "",
}) {
  const targets = targetWordsForChapter(targetDurationSec);
  const minScenes = Math.max(5, Math.min(18, Math.round(targetDurationSec / 14)));
  const chIdx = Number(chapter?.chapter_index) || 1;
  const totalCh = Number(chapter?.total_chapters) || 1;
  const isFirst = chIdx === 1;
  const isLast = chIdx === totalCh;

  const systemPrompt = `You write high-retention Arabic documentary chapter scripts with rich narration, natural storytelling, and optional short quote/dialogue speaker shifts.
Return ONLY valid JSON (no markdown, no English director cues on screen):
{"chapter_index":${chIdx},"title":"${String(chapter?.title || `الفصل ${chIdx}`).replace(/"/g, "'")}","covered_points":["نقطة جديدة 1","نقطة جديدة 2"],"open_loop_out":"سؤال/جسر تشويق للفصل التالي","scenes":[{"start_sec":0,"end_sec":12,"speaker":"host","headline":"عنوان عربي قصير","narration":"تعليق صوتي غني وممتع بالعربية","on_screen":"نص عربي مختصر أو فارغ","visual_type":"clocks|light|formula|bars|comic"}]}`;

  const userPrompt = `DOCUMENTARY TOPIC: ${topic}
CHAPTER ${chIdx}/${totalCh}: ${chapter?.title || ""}
SUMMARY: ${chapter?.summary || ""}
VISUAL FOCUS: ${chapter?.visual_focus || ""}
TARGET LENGTH: ${targetDurationSec}s | EXACT WORD DENSITY TARGET: ${targets.min}-${targets.max} Arabic words across AT LEAST ${minScenes} distinct scenes.
DIALECT: ${dialect} | STYLE: ${style}

${coveredPoints.length ? `ALREADY COVERED (DO NOT REPEAT): ${coveredPoints.slice(-8).join(" | ")}` : ""}
${openLoops.length ? `OPEN LOOPS TO PAY OFF / BUILD ON: ${openLoops.slice(-4).join(" | ")}` : ""}

MANDATORY RETENTION & CRAFT RULES:
1. ${isFirst ? "COLD-OPEN HOOK (0-30s): Start instantly with a gripping paradox, mystery, or shocking fact. NEVER use 'أهلاً بكم في فيديو اليوم' or generic greetings." : "Start straight with momentum from the previous chapter's open loop."}
2. PATTERN INTERRUPTS every 20-40s: alternate story beat, shocking comparison/stat, rhetorical question, concrete analogy, and visual/equation reveal.
3. DIALOGUE / VOICE VARIETY: include at least 1 short quote or contrasting voice beat ("speaker": "quote" or "host") where natural.
4. VISUAL VARIETY: NEVER use the same visual_type in two consecutive scenes. Cycle cleanly across clocks, light, formula, bars, comic.
5. ${isLast ? "PAYOFF & CLOSING: Resolve all major open loops with a memorable takeaway." : "CHAPTER CLIFFHANGER: End the final scene with a sharp curiosity bridge / unresolved question pulling into Chapter " + (chIdx + 1) + "."}
6. CLEAN ARABIC ONLY: headline, narration, and on_screen must be natural Arabic (zero English director instructions).
${retryNote ? `\nCRITICAL RETRY FIX: ${retryNote}` : ""}`;

  return { systemPrompt, userPrompt };
}
