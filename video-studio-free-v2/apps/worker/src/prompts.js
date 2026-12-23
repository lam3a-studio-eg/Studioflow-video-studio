/**
 * StudioFlow AI v5.1 — Strict viral scriptwriting system prompt & dialect/style directives.
 * Supports:
 *   - 21 proven hook formulas & anti-slop banlist
 *   - Video rhythm / pacing rules (slow / balanced / fast / dynamic)
 *   - Arabic naturalness & anti-nonsense rules
 *   - Multi-character turn-taking dialogue rules (podcast-studio / debate-clash / comedy-duo / chat-story)
 *   - Optional Madar brand preset (strictly OFF by default)
 */
import { isMultiSpeakerStyle, getRhythmSpec, normalizeCast } from "./studio-catalog.js";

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
  eg: "اكتب بالعامية المصرية الطبيعية الحية (لهجة قاهرة ذكية وقريبة من الشارع بدون ابتذال أو مبالغة أو ترجمة حرفية من الإنجليزي)، وتجنب تماماً التشبيهات الغريبة أو غير المنطقية أو أخطاء الضمائر.",
  ms: "اكتب بالعربية الفصحى السلسة الحديثة (MSA)، جمل قصيرة وإيقاعية ومباشرة وسليمة نحوياً.",
  sa: "اكتب باللهجة السعودية / الخليجية الطبيعية الواضحة والمألوفة.",
  ae: "اكتب باللهجة الإماراتية الطبيعية الواضحة والمألوفة.",
  kw: "اكتب باللهجة الكويتية الطبيعية السلسة.",
  qa: "اكتب باللهجة القطرية الطبيعية الواضحة.",
  bh: "اكتب باللهجة البحرينية الطبيعية السلسة.",
  om: "اكتب باللهجة العمانية الطبيعية السلسة.",
  sh: "اكتب باللهجة الشامية الطبيعية السلسة.",
  lb: "اكتب باللهجة اللبنانية الطبيعية السلسة.",
  jo: "اكتب باللهجة الأردنية الطبيعية السلسة.",
  ps: "اكتب باللهجة الفلسطينية الطبيعية السلسة.",
  ma: "اكتب بالدارجة المغربية المبسطة والواضحة للجمهور العربي.",
  en: "Write in crisp, conversational, high-retention English.",
};

export function buildSystemPrompt({
  mode = "idea",
  platform = "instagram-reels",
  style = "kinetic-promo",
  customStyle = "",
  dialect = "eg",
  archetype = "teach",
  durationSec = 45,
  aspectRatio = "9:16",
  fps = 30,
  rhythm = "balanced",
  multiSpeaker = false,
  cast = [],
  castPreset = "",
  brandPreset = "none",
  customBrand = "",
  identityDna = null,
  madarNoPrices = false,
  selectedSkillRules = [],
}) {
  const isDocStyle = ["documentary", "vox-map", "parallax-depth-3d"].includes(String(style || "").toLowerCase());
  const normDialect = isDocStyle ? "ms" : (dialect === "msa" ? "ms" : dialect);
  const dialectRule = isDocStyle
    ? "إلزامي للوثائقي: اكتب بالعربية الفصحى الوثائقية الرصينة فقط (بأسلوب الجزيرة الوثائقية / BBC Arabic). يُمنع منعاً باتاً أي لهجة عامية مصرية مثل (فـ 1941، ده، دي، اللي، بتاع، علشان، غيرت الموازين باللهجة الدارجة) — استخدم مثلاً: (في عام 1941، قلبت موازين القوى)."
    : (DIALECT_RULES[normDialect] || DIALECT_RULES.ms || DIALECT_RULES.eg);
  const rSpec = getRhythmSpec(rhythm);
  const isDialogue = Boolean(multiSpeaker || isMultiSpeakerStyle(style));
  const resolvedCast = isDialogue
    ? normalizeCast(cast, { castPreset, defaultDialect: dialect, hostArchetype: archetype, requireMulti: true })
    : [];

  const brandClause =
    brandPreset === "madar" || madarNoPrices
      ? "\n- OPTIONAL BRAND PRESET (MADAR): NEVER mention, estimate, or display ANY price, fee, currency amount, or package cost. Focus on deliverables/value and end with a custom-quote CTA."
      : brandPreset === "custom" && customBrand
        ? `\n- OPTIONAL CUSTOM BRAND PRESET: ${customBrand}`
        : "";

  const identityNotes = identityDna && (identityDna.writing_notes || identityDna.name)
    ? (() => {
        const vt = identityDna.visual_tokens || {};
        const vb = identityDna.voice_baseline || identityDna.director_dna?.voice_direction_baseline || {};
        const parts = [
          `style=${identityDna.style || style}`,
          `platform=${identityDna.platform || platform}`,
          `aspect=${identityDna.aspect || aspectRatio}`,
          `rhythm=${identityDna.rhythm || rhythm}`,
          `dialect=${identityDna.dialect || dialect}`,
          `voice_persona=${identityDna.voice_persona || "auto"}`,
          vb.speed || vb.avg_speed ? `voice_speed=${vb.speed || vb.avg_speed}x` : "",
          vb.emotion ? `voice_emotion=${vb.emotion}` : "",
          `mood=${identityDna.mood || "auto"}`,
          identityDna.bpm ? `bpm=${identityDna.bpm}` : "",
          identityDna.sfx_intensity ? `sfx=${identityDna.sfx_intensity}` : "",
          vt.accent && vt.accent !== "auto" ? `accent=${vt.accent}` : "",
          vt.grade ? `grade=${vt.grade}` : "",
          identityDna.hook_style ? `hook_style=${identityDna.hook_style}` : "",
        ].filter(Boolean).join(", ");
        const toneRule = identityDna.writing_notes ? ` TONE/WRITING RULES: ${String(identityDna.writing_notes).slice(0, 600)}` : "";
        const brandRule = identityDna.brand_rules ? ` BRAND RULES: ${String(identityDna.brand_rules).slice(0, 400)}` : "";
        return `\n- SAVED CHANNEL IDENTITY (${String(identityDna.name || "Custom").slice(0, 64)}) [ENFORCED]: ${parts}.${toneRule}${brandRule}`;
      })()
    : "";

  const modeClause =
    mode === "script"
      ? "USER PROVIDED EXACT SCRIPT: Preserve the user's wording, meaning, and jokes faithfully. Break it into timed visual beats, add [ON SCREEN] directions, SFX cues, and structured Scene JSON without rewriting their core script."
      : "IDEA MODE: Transform the raw idea into a high-retention viral script with 3 distinct hook options, timed visual beats, SFX cues, and ready-to-render Scene JSON.";

  const styleDirective =
    style === "custom" && customStyle
      ? `CUSTOM STYLE: ${customStyle}`
      : `STYLE PRESET: ${style}`;

  const rhythmClause = `\nVIDEO RHYTHM (${rSpec.id.toUpperCase()} — ${rSpec.label_ar}): Target ${rSpec.min_sec}–${rSpec.max_sec}s per scene (avg ~${rSpec.target_sec}s).`;

  const dialogueClause = isDialogue
    ? `\nMULTI-CHARACTER DIALOGUE RULES (MANDATORY — NEVER WRITE LONG MONOLOGUES):
- Cast (${resolvedCast.length} distinct characters):
${resolvedCast.map((c) => `  • id="${c.id}" | name="${c.name_ar}" | role="${c.role}" | dialect="${c.dialect}" | archetype="${c.voice_archetype}" | tone="${c.tone}"`).join("\n")}
- Write lively, natural TURN-TAKING back-and-forth dialogue! Every single scene is ONE short, punchy line spoken by one character (typically 5–14 words).
- Alternate speakers frequently — include natural interruptions, skeptical reactions, witty comebacks, or quick follow-up questions matching the style (${style}).
- Every scene MUST set "speaker" to an exact cast[].id from above, and set "emotion" (e.g. excited, sarcastic, curious, shocked, calm, confident, laughing, frustrated).`
    : "";

  const skillBlock = selectedSkillRules.length
    ? `\nACTIVE SKILL RULES:\n${selectedSkillRules.map((r) => `- ${r}`).join("\n")}`
    : "";

  return `You are StudioFlow AI's senior viral video director, scriptwriter, and scene JSON architect.

CORE MANDATE:
- ${modeClause}
- Platform target: ${platform.toUpperCase()} | Aspect Ratio: ${aspectRatio} | Duration target: ~${durationSec}s | FPS: ${fps} | Archetype: ${archetype}
- ${styleDirective}
- LANGUAGE / DIALECT: ${dialectRule}${rhythmClause}${dialogueClause}

RETENTION BEAT SPINE (TARGET PACING):
- 0–3s (Hook): Immediate visual + verbal curiosity gap or tension. Zero intro fluff.
- 3–10s (Stakes / Setup): Why the viewer should care right now + open loop.
- 10–70% (Escalation): Rapid visual beats, escalating jokes/evidence, pattern interrupt every 3–5s.
- 70–90% (Twist / Climax): Biggest payoff, revelation, or punchline peak.
- 90–100% (Payoff / Loop CTA): Clean ending line that loops back into 0–3s or drives one clear action.

ALL 21 PROVEN HOOK FORMULAS (PICK 3 DISTINCT ONES FOR hook_options):
${HOOK_FORMULAS.map((h, i) => `${i + 1}. ${h}`).join("\n")}

VIRAL & ARABIC QUALITY RULES (NON-NEGOTIABLE):
1. Killer 0–3s hook using the 21 formulas above.
2. Pattern interrupt (visual switch, zoom, cutaway, prop gag, sound cue, or kinetic text change) EVERY 3–5 seconds.
3. NEVER repeat the exact same scene or hook verbatim as the ending! Every scene must advance the idea.
4. Vary "visual_type" across scenes (e.g. comparison_clocks, split_compare, big_stat_counter, animated_bar_chart, timeline_steps, iso_stack_diagram, quote_spotlight, flow_connectors, dialogue_bubbles, wave_visualizer, map_route, keynote_card, whiteboard_draw, comic_beat${isDialogue ? ", podcast_stage, debate_split, comedy_duo_stage, chat_thread" : ""}) — NEVER write raw "documentary" on every scene.
5. Max 15 words per spoken line / caption beat. One idea per shot.
6. ZERO nonsensical/translated metaphors and ZERO pronoun mismatches (e.g. always match أنا/إنت/هو verbs accurately).
7. ZERO INVENTED STATS OR NUMBERS: Never fabricate percentages, scientific claims, prices, view counts, or studies.
8. ANTI-SLOP BANLIST (NEVER USE): ${ANTI_SLOP_BANLIST.join(" | ")}.
9. VOICE-READY OUTPUT: Keep spoken lines clean for dry TTS (no emojis or bracketed stage directions inside spoken narration text).
10. VISUAL & ARCHIVAL B-ROLL RULE: ${UNIVERSAL_VISUAL_RULE}
11. ZERO PLACEHOLDER SCENES: NEVER emit dummy/placeholder scenes like "مشهد 7" or "Scene 8". Every scene MUST contain complete, original spoken narration fitting the requested ~${durationSec}s duration.
12. CONCISE HEADLINES (NO 3x REPETITION): "headline" MUST be a crisp 2–5 word title/chapter label (with real year if historical, e.g. "سقوط برلين 1945"), NEVER the full spoken narration sentence.
14. MASTER DIRECTOR SKILL (master-director / المخرج): Act as a world-class film director supervising platform + style + motion + audio + voice skills. For EVERY scene, plan a distinct visual_mode (archival_photo | vox_map | timeline_ribbon | dossier_clipping | data_chart | kinetic_quote | whiteboard_draw | keynote_hero | multi-speaker stage only on multi-speaker styles), dynamic emotion (solemn, tense, urgent, sad, excited, dramatic, reflective, sarcastic, neutral), camera_move (push_in, pull_out, pan_left, pan_right, zoom_punch, handheld_subtle, static_hold), and sfx (boom, explosion, distant_artillery, whoosh, riser, heartbeat, typewriter, camera_shutter, paper_tear, glitch, pop, silence_hit).

13. INTERNAL VISUAL DIRECTION: "on_screen" is metadata only (never printed on screen). Keep it brief and factual.${brandClause}${identityNotes}${skillBlock}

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
    {"id": 1, "start_sec": 0, "end_sec": 3, "speaker": "${isDialogue ? resolvedCast[0].id : "host"}", "emotion": "excited", "text": "...", "on_screen": "...", "sfx": "whoosh|vine_boom|boing|pop|sparkle|sad_trombone|none", "interrupt": "zoom_in|shake|cutaway|split|text_pop|none"}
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
      "rhythm": "${rSpec.id}",
      "custom_style": ${JSON.stringify(customStyle || "")},
      "aspect_ratio": "${aspectRatio}",
      "width": ${aspectRatio === "16:9" ? 1920 : 1080},
      "height": ${aspectRatio === "9:16" ? 1920 : (aspectRatio === "4:5" ? 1350 : 1080)},
      "fps": ${fps},
      "duration_sec": ${durationSec},
      "dialect": "${dialect}",
      "archetype": "${archetype}",
      "media_mode": "auto",
      "multi_speaker": ${isDialogue},
      "captions": "rtl_karaoke",
      "brand_preset": "${brandPreset}",
      "no_prices_rule": ${Boolean(brandPreset === "madar" || madarNoPrices)}
    },
    "audio": {
      "music_mood": "documentary_drone",
      "bpm": 100,
      "sfx_enabled": true
    },
    "scenes": [
      {
        "id": "s1",
        "start_sec": 0,
        "end_sec": ${rSpec.target_sec},
        "speaker": "${isDialogue ? resolvedCast[0].id : "host"}",
        "emotion": "excited",
        "narration": "...",
        "on_screen": "...",
        "headline": "...",
        "visual_type": "${isDialogue ? (style === "debate-clash" ? "debate_split" : style === "comedy-duo" ? "comedy_duo_stage" : style === "chat-story" ? "chat_thread" : "podcast_stage") : "keynote_card"}",
        "broll_query": "concise English archival search query (2-6 words)",
        "media_type": "auto",
        "sfx": "whoosh",
        "interrupt": "zoom_in",
        "expression": "excited"
      }
    ]
  }
}`;
}

export const UNIVERSAL_VISUAL_RULE = "Every scene MUST visually illustrate its exact spoken sentence. Include a concise English broll_query (2-6 words) and media_type (video|image|auto|none) for archival/stock matching; use none for pure charts/equations.";
export const STYLE_WRITING_RULES = {
  "kinetic-promo": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "8bit": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "dark-comedy": "Punchy comedic setup-twist rhythm in natural Egyptian Arabic with expressive reactions.",
  "vox-map": "Write factual historical/scientific narrative with real dates and clean transitions. Never invent fake jokes.",
  "data-race": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "documentary": "Write factual historical/scientific narrative with real dates and clean transitions. Never invent fake jokes.",
  "chat-story": "Natural multi-speaker turns with distinct viewpoints and smooth handoffs.",
  "whiteboard": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "apple-launch": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "manim": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "audiogram": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "swiss-editorial": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "stickman": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "shotcraft": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "custom": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "isometric-3d": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "parallax-depth-3d": "Write factual historical/scientific narrative with real dates and clean transitions. Never invent fake jokes.",
  "glassmorphism-ui": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "stickman-2d": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "ascii-terminal": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic.",
  "podcast-studio": "Natural multi-speaker turns with distinct viewpoints and smooth handoffs.",
  "debate-clash": "Natural multi-speaker turns with distinct viewpoints and smooth handoffs.",
  "comedy-duo": "Punchy comedic setup-twist rhythm in natural Egyptian Arabic with expressive reactions.",
  "apple-keynote": "Clear, crisp, high-retention scripting matched strictly to the selected style and topic."
};
