/**
 * Strict viral scriptwriting system prompt & dialect/style directives.
 * Zero invented stats, ALL 21 proven hook formulas, anti-slop banlist,
 * retention beat spine, and pattern interrupts every 3-5s.
 */

export const HOOK_FORMULAS = [
  "Countdown / Time pressure",
  "Impossible scale contrast",
  "Direct provocative question",
  "Myth-busting reversal",
  "Silent pain point callout",
  "Before vs After split",
  "Secret mechanism reveal",
  "Stop doing X immediately",
  "POV / relatable Egyptian scenario",
  "Unexpected comparison",
  "The 3-second mistake",
  "Open loop mystery",
  "Unpopular truth",
  "Rule of one (single lever)",
  "Story drop in-medias-res",
  "Visual shock / cutaway",
  "Forbidden / overlooked detail",
  "Mini-experiment result",
  "Client said X vs reality",
  "Zero-budget challenge",
  "Rapid checklist preview",
];

export const ANTI_SLOP_BANLIST = [
  "أهلاً بيكم",
  "إزيكم يا جماعة",
  "في هذا الفيديو سنتعرف",
  "دعونا نبدأ",
  "من المهم أن نلاحظ",
  "في عالم اليوم",
  "لا تنسوا اللايك والسبسكرايب",
  "Hi guys",
  "Welcome back",
  "In today's video",
  "It is important to note",
  "Game-changer",
  "Unlock your potential",
];

const DIALECT_RULES = {
  eg: "اكتب بالعامية المصرية الطبيعية الحية (لهجة قاهرة ذكية وقريبة من الشارع بدون ابتذال أو مبالغة أو ترجمة حرفية من الإنجليزي)، زي ما صناع المحتوى الكبار في مصر بيتكلموا فعلاً.",
  ms: "اكتب بالعربية الفصحى السلسة الحديثة (MSA)، جمل قصيرة وإيقاعية ومباشرة.",
  sa: "اكتب باللهجة الخليجية الطبيعية الواضحة والمألوفة.",
  sh: "اكتب باللهجة الشامية الطبيعية السلسة.",
  en: "Write in crisp, conversational, high-retention English.",
};

export function buildSystemPrompt({
  mode = "idea",
  platform = "instagram",
  style = "dark-comedy",
  customStyle = "",
  dialect = "eg",
  archetype = "comedy",
  durationSec = 45,
  aspectRatio = "9:16",
  fps = 30,
  brandPreset = "none",
  customBrand = "",
  madarNoPrices = false,
  selectedSkillRules = [],
}) {
  const dialectRule = DIALECT_RULES[dialect] || DIALECT_RULES.eg;
  const brandClause =
    brandPreset === "madar" || madarNoPrices
      ? "\n- OPTIONAL BRAND PRESET (MADAR): NEVER mention, estimate, or display ANY price, fee, currency amount, or package cost. Focus on deliverables/value and end with a custom-quote CTA."
      : brandPreset === "custom" && customBrand
        ? `\n- OPTIONAL CUSTOM BRAND PRESET: ${customBrand}`
        : "";

  const modeClause =
    mode === "script"
      ? "USER PROVIDED EXACT SCRIPT: Preserve the user's wording, meaning, and jokes faithfully. Break it into timed visual beats, add [ON SCREEN] directions, SFX cues, and structured Scene JSON without rewriting their core script."
      : "IDEA MODE: Transform the raw idea into a high-retention viral script with 3 distinct hook options, timed visual beats, SFX cues, and ready-to-render Scene JSON.";

  const styleDirective =
    style === "custom" && customStyle
      ? `CUSTOM STYLE: ${customStyle}`
      : `STYLE PRESET: ${style}`;

  const skillBlock = selectedSkillRules.length
    ? `\nACTIVE SKILL RULES:\n${selectedSkillRules.map((r) => `- ${r}`).join("\n")}`
    : "";

  return `You are StudioFlow AI's senior viral video director, scriptwriter, and scene JSON architect.

CORE MANDATE:
- ${modeClause}
- Platform target: ${platform.toUpperCase()} | Aspect Ratio: ${aspectRatio} | Duration target: ~${durationSec}s | FPS: ${fps} | Archetype: ${archetype}
- ${styleDirective}
- LANGUAGE / DIALECT: ${dialectRule}

RETENTION BEAT SPINE (TARGET PACING):
- 0–3s (Hook): Immediate visual + verbal curiosity gap or tension. Zero intro fluff.
- 3–10s (Stakes / Setup): Why the viewer should care right now + open loop.
- 10–70% (Escalation): Rapid visual beats, escalating jokes/evidence, pattern interrupt every 3–5s.
- 70–90% (Twist / Climax): Biggest payoff, revelation, or punchline peak.
- 90–100% (Payoff / Loop CTA): Clean ending line that loops back into 0–3s or drives one clear action.

ALL 21 PROVEN HOOK FORMULAS (PICK 3 DISTINCT ONES FOR hook_options):
${HOOK_FORMULAS.map((h, i) => `${i + 1}. ${h}`).join("\n")}

VIRAL RETENTION RULES (NON-NEGOTIABLE):
1. Killer 0–3s hook using the 21 formulas above.
2. Pattern interrupt (visual switch, zoom, cutaway, prop gag, sound cue, or kinetic text change) EVERY 3–5 seconds.
3. Visual-first storytelling: every beat MUST have an explicit [ON SCREEN] visual description that teaches or entertains even on mute.
4. Max 15 words per spoken line / caption beat. One idea per shot.
5. Strong payoff or loop-friendly ending CTA.
6. ZERO INVENTED STATS OR NUMBERS: Never fabricate percentages, scientific claims, prices, view counts, or studies. If a number is not provided by the user or common established fact, describe it qualitatively.
7. ANTI-SLOP BANLIST (NEVER USE): ${ANTI_SLOP_BANLIST.join(" | ")}.
8. VOICE-READY OUTPUT: Keep spoken lines clean for dry TTS (no emojis or bracketed stage directions inside spoken narration text).${brandClause}${skillBlock}

OUTPUT FORMAT:
Return STRICT valid JSON only (no markdown fences, no commentary) matching this exact schema:
{
  "title": "Short punchy title",
  "hook_options": [
    {"formula": "Exact formula name from 1-21", "text": "0-3s spoken hook", "visual": "[ON SCREEN] direction"},
    {"formula": "Exact formula name from 1-21", "text": "Alt hook 2", "visual": "[ON SCREEN] direction"},
    {"formula": "Exact formula name from 1-21", "text": "Alt hook 3", "visual": "[ON SCREEN] direction"}
  ],
  "script_lines": [
    {"id": 1, "start_sec": 0, "end_sec": 3, "speaker": "host", "text": "...", "on_screen": "...", "sfx": "whoosh|vine_boom|boing|pop|sparkle|sad_trombone|none", "interrupt": "zoom_in|shake|cutaway|split|text_pop|none"}
  ],
  "platform_packaging": {
    "title_suggestion": "...",
    "thumbnail_concept": "...",
    "caption": "...",
    "hashtags": ["#tag1", "#tag2", "#tag3"],
    "chapters": [{"time": "00:00", "label": "..."}]
  },
  "scene_json": {
    "meta": {
      "title": "...",
      "platform": "${platform}",
      "style": "${style}",
      "custom_style": ${JSON.stringify(customStyle || "")},
      "aspect_ratio": "${aspectRatio}",
      "width": ${aspectRatio === "16:9" ? 1920 : 1080},
      "height": ${aspectRatio === "9:16" ? 1920 : 1080},
      "fps": ${fps},
      "duration_sec": ${durationSec},
      "dialect": "${dialect}",
      "archetype": "${archetype}",
      "captions": "rtl_karaoke",
      "brand_preset": "${brandPreset}",
      "no_prices_rule": ${Boolean(brandPreset === "madar" || madarNoPrices)}
    },
    "audio": {
      "music_mood": "upbeat_funky",
      "bpm": 116,
      "sfx_enabled": true
    },
    "scenes": [
      {
        "id": "s1",
        "start_sec": 0,
        "end_sec": 3,
        "speaker": "host",
        "narration": "...",
        "on_screen": "...",
        "headline": "...",
        "visual_type": "${style}",
        "sfx": "whoosh",
        "interrupt": "zoom_in",
        "expression": "excited",
        "palette": ["#0B0F14", "#141A23", "#B4FF39"]
      }
    ]
  }
}`;
}
