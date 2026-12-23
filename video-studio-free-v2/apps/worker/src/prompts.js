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


MASTER DIRECTOR PRE-SCRIPT SUPERVISION (MANDATORY BEFORE WRITING A SINGLE WORD):
- WALTER MURCH'S RULE OF SIX (CUT & SCENE PRIORITY):
  1) Emotion (51%)  2) Story (23%)  3) Rhythm (10%)  4) Eye-trace (7%)  5) 2D plane (5%)  6) 3D space (4%).
  Never cut arbitrarily or keep uniform flat timing — every cut must serve an emotional turn or insight.
- SHORT-FORM RETENTION ARC:
  0–1.5s pattern-interrupt hook → relatable tension/conflict → concrete visual metaphor → twist/insight → sharp payoff/loop back to start.
- SHOW, DON'T TELL (MANDATORY PER-SCENE VISUAL FIELDS):
  Every scene MUST specify rich, non-generic visual direction:
  * "environment": concrete physical setting (e.g. cluttered study desk at dusk, glowing brain chemistry lab, quiet bedroom night sky, busy café table, modern stage — NEVER blank void!).
  * "characters": array of characters in frame (e.g. ["hero"], ["hero","mentor"]).
  * "character_action": physical interaction with props or another character (e.g. "slumps over laptop clutching forehead", "points at rising glucose graph", "exhales deeply with shoulders dropping" — NEVER standing frozen waving 1 arm!).
  * "props": concrete visual objects on stage (e.g. ["coffee cup","low-battery bar","glucose curve chart"]).
  * "camera_shot": vary across scenes ("WS" | "MS" | "CU" | "ECU" | "low_angle" | "high_angle").
  * "lighting_mood": e.g. "warm_amber_dusk", "cool_blue_tension", "moonlit_calm", "bright_triumph_gold".
  * "visual_metaphor": concrete visual comparison carrying the line's meaning.
  * "beat_duration": vary pacing dynamically (e.g. 2.8s punchy hook, 4.5s tense build, 3.2s reveal, 5.0s calm reflection — NO flat 4s-4s-4s!).
- DIALOGUE & EDITING RHYTHM:
  Specify J-cut/L-cut cues where tension peaks, deliberate pauses ("..." / "،") before reveals, and contrast slow tension against rapid punchlines.
- STRICT DIALECT-SPECIFIC voice_text vs CLEAN on_screen:
  ALWAYS separate "on_screen" (crisp, clean 2–5 word visual headline WITHOUT heavy diacritics/tashkeel) from "voice_text" (strictly matched to selected dialect "${dialect}"):
  * If dialect is "eg" (Egyptian Arabic): write "voice_text" in natural spoken Egyptian Arabic as Egyptians actually say it (عشان، دلوقتي، بتاع، مفيش، إزاي، لأ، كده، هتلاقي، بيسرب، natural pauses ('،' / '...' / '!'), ZERO stiff textbook MSA words like لذلك/الآن/الذي/لا يوجد/كيف).
  * If dialect is "ms" (Modern Standard Arabic / فصحى): write "voice_text" in rich, eloquent Modern Standard Arabic WITH accurate Tashkeel (تشكيل دقيق على الحروف وأواخر الكلمات والضبط النحوي) so TTS pronounces crisp, unmistakable authentic Fusha! Keep "on_screen" clean without cluttered diacritics.
  * For any other dialect (Gulf sa/ae/kw/qa/bh/om, Levantine, Maghrebi, etc.): write "voice_text" naturally in that exact dialect as spoken by native speakers, with natural pauses and clean pronunciation cues.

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
6. UNIFIED ARABIC PROOFREADING PASS (MANDATORY ON title, on_screen, caption, headline, narration, AND voice_text): Check spelling, doubled letters, hamza consistency (for MSA/ms), pronoun agreement (أنا/إنت/هو), idiomatic phrasing (zero literal machine-translated phrases), AND strict verb-transitivity agreement in Egyptian Arabic (e.g. transitive 'عقلك بيسرب طاقة' NOT intransitive 'عقلك بيتسرب طاقة'; 'الطاقة بتتسرب' is valid only without an object). Keep heavy Tashkeel STRICTLY inside 'voice_text' when dialect='ms' — keep 'on_screen', 'headline', and 'caption' clean and readable.
6b. STICKMAN VISUAL CRAFT PRINCIPLES (when style is stickman / stickman-2d / whiteboard): Apply Alan Becker's 12 Principles (volume-preserving squash & stretch, anticipation before motion, follow-through, exaggerated silhouette posture), clear line-weight hierarchy (bold hero foreground vs thinner muted receding background), atmospheric perspective (one saturated focal anchor), expressive comic reaction pop-ups (sweat drop, exclamation burst, lightbulb, speed lines), and a visual beat change every 2–3s.
6c. AI STORYBOARD MODE (STRICTLY for style = stickman or stickman-2d ONLY — NEVER emit image_prompt for data-race, manim, ascii-terminal, chat-story, swiss-editorial, or any data/UI/code style!): For EVERY stickman/stickman-2d scene (target 1 fresh image every 2.5–4 seconds), also output: "image_prompt" (crisp English visual description of the concrete scene, setting, props, character pose/expression, lighting, ending with NO text/letters/watermarks/UI frames), "character_anchor" (short English phrase locking the exact protagonist appearance across all scenes of this video), "camera_motion" (push_in | pull_out | pan_left | pan_right | punch_zoom | handheld_shake), "transition_in" (cut | whip | zoom_cut | flash | crossfade), "beat_fx" (none | speed_lines | sparks | sweat | alert | vignette_pulse).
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
    {"id": 1, "start_sec": 0, "end_sec": 3, "speaker": "${isDialogue ? resolvedCast[0].id : "host"}", "emotion": "excited", "text": "...", "voice_text": "...", "on_screen": "...", "sfx": "whoosh|vine_boom|boing|pop|sparkle|sad_trombone|none", "interrupt": "zoom_in|shake|cutaway|split|text_pop|none"}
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
        "on_screen": "crisp 2-5 word visual headline",
        "voice_text": "true spoken Egyptian/target-dialect TTS line with natural pauses...",
        "headline": "...",
        "environment": "concrete layered setting (never blank void)",
        "characters": ["hero"],
        "character_action": "specific articulated action interacting with props",
        "props": ["prop_1", "prop_2"],
        "camera_shot": "WS|MS|CU|ECU|low_angle|high_angle",
        "lighting_mood": "warm_amber_dusk|cool_blue_tension|moonlit_calm|bright_triumph_gold",
        "visual_metaphor": "concrete visual metaphor for this beat",
        "beat_duration": 3.8,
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

/**
 * v9.1 Dedicated 2nd-Pass LLM Arabic Proofreader.
 * Runs right after script generation + normalization inside /api/script.
 * Strictly validates schema & lengths so it can NEVER drop fields or break scenes,
 * and silently keeps original text on any LLM error/timeout.
 */
export async function proofreadScriptWithLLM(env, rawResult, opts = {}) {
  const dialect = String(opts.dialect || rawResult?.scene_json?.meta?.dialect || "eg").toLowerCase();
  const isMsa = dialect === "ms" || dialect === "msa";
  const routerFn = opts.routerFn;
  const deterministicFn = opts.deterministicFn || null;
  const safeClone = rawResult && typeof rawResult === "object" ? JSON.parse(JSON.stringify(rawResult)) : rawResult;
  const scenes = Array.isArray(safeClone?.scene_json?.scenes) ? safeClone.scene_json.scenes : [];
  if (!routerFn || scenes.length === 0) {
    return { result: safeClone, proofread_meta: { applied: false, changed_fields: [], reason: "no_router_or_scenes" } };
  }

  const dialectSpec = isMsa
    ? `DIALECT = ms (Modern Standard Arabic / فصحى):
- Write voice_text in crisp, eloquent MSA WITH accurate Tashkeel (تشكيل دقيق على الحروف وأواخر الكلمات والضبط النحوي) for unmistakable authentic Fusha TTS.
- Keep title, headline, on_screen, and caption CLEAN without heavy diacritics/Tashkeel.`
    : dialect === "eg"
      ? `DIALECT = eg (Egyptian Arabic):
- Keep ALL spoken lines in natural spoken Egyptian Arabic (عشان، دلوقتي، بتاع، مفيش، إزاي، لأ، كده، هتلاقي، بيسرب).
- Fix verb transitivity (e.g. 'عقلك بيسرب طاقة' NOT 'عقلك بيتسرب طاقة'), spelling, hamza/taa-marbouta, and awkward literal translations.
- ZERO stiff textbook MSA leaks and ZERO heavy diacritics on screen.`
      : `DIALECT = ${dialect}:
- Preserve native phrasing of this exact dialect while fixing spelling, grammar, hamza/taa-marbouta, and awkward literal translations.`;

  const sysPrompt = `You are a senior Arabic copy editor and broadcast voice-over proofreader.
Inspect the JSON payload below and fix ONLY language errors across title, headline, on_screen, caption, narration, and voice_text:
1. Arabic spelling, hamza, taa-marbouta (ة/ه), and verb transitivity (e.g. 'بيتسرب طاقة' -> 'بيسرب طاقة').
2. Awkward literal translations, doubled words, and unnatural phrasing.
3. Strict dialect fidelity:
${dialectSpec}
4. Do NOT change meaning, scene count, ids, or drop any scene.
Return STRICT JSON ONLY with this exact shape:
{
  "title": "corrected title",
  "scenes": [
    { "id": 1, "headline": "...", "on_screen": "...", "caption": "...", "narration": "...", "voice_text": "..." }
  ]
}`;

  const payload = {
    title: safeClone.title || safeClone.scene_json?.meta?.title || "",
    scenes: scenes.map((s, i) => ({
      id: s.id ?? i + 1,
      headline: s.headline || "",
      on_screen: s.on_screen || "",
      caption: s.caption || "",
      narration: s.narration || s.text || "",
      voice_text: s.voice_text || s.narration || s.text || "",
    })),
  };

  const validReplacement = (orig, next, { stripTashkeel = false } = {}) => {
    if (typeof next !== "string") return null;
    let clean = next.trim();
    if (!clean) return null;
    if (deterministicFn) clean = deterministicFn(clean, dialect, { stripHeavyTashkeel: stripTashkeel });
    else if (stripTashkeel) clean = clean.replace(/[\u064B-\u0652\u0670]/g, "");
    const oLen = String(orig || "").trim().length;
    if (oLen >= 4) {
      const ratio = clean.length / oLen;
      if (ratio < 0.35 || ratio > 2.2) return null;
    }
    return clean;
  };

  try {
    const resp = await routerFn(env, sysPrompt, JSON.stringify(payload), { maxTokens: 3072, temperature: 0.15, role: "proofread" });
    const parsed = resp?.result && typeof resp.result === "object" ? resp.result : null;
    if (!parsed || !Array.isArray(parsed.scenes)) {
      return { result: safeClone, proofread_meta: { applied: false, changed_fields: [], reason: "invalid_schema" } };
    }

    const changed = [];
    const newTitle = validReplacement(payload.title, parsed.title, { stripTashkeel: true });
    if (newTitle && newTitle !== payload.title) {
      safeClone.title = newTitle;
      if (safeClone.scene_json?.meta) safeClone.scene_json.meta.title = newTitle;
      changed.push("title");
    }

    const byId = new Map(parsed.scenes.map((x, idx) => [String(x?.id ?? idx + 1), x]));
    scenes.forEach((s, i) => {
      const fix = byId.get(String(s.id ?? i + 1)) || parsed.scenes[i];
      if (!fix || typeof fix !== "object") return;
      for (const field of ["headline", "on_screen", "caption", "narration", "voice_text"]) {
        const origVal = s[field] || (field === "voice_text" ? s.narration || "" : "");
        if (!origVal && !fix[field]) continue;
        const isVoice = field === "voice_text";
        const stripTashkeel = !isVoice || !isMsa;
        const rep = validReplacement(origVal, fix[field], { stripTashkeel });
        if (rep && rep !== origVal) {
          s[field] = rep;
          changed.push(`scenes[${i}].${field}`);
        }
      }
    });

    // Mirror corrected narration/voice_text onto script_lines if parallel array exists
    if (Array.isArray(safeClone.script_lines)) {
      safeClone.script_lines.forEach((ln, i) => {
        const sc = scenes[i];
        if (!sc) return;
        if (sc.voice_text && ln.voice_text !== sc.voice_text) ln.voice_text = sc.voice_text;
        if (sc.on_screen && ln.on_screen !== sc.on_screen) ln.on_screen = sc.on_screen;
        if (sc.narration && ln.text && ln.text !== sc.narration) ln.text = sc.narration;
      });
    }

    return {
      result: safeClone,
      proofread_meta: {
        applied: true,
        changed_fields: changed,
        changed_count: changed.length,
        provider: resp?.provider || null,
        model: resp?.model || null,
      },
    };
  } catch (err) {
    return {
      result: safeClone,
      proofread_meta: {
        applied: false,
        changed_fields: [],
        reason: "proofreader_error",
        error: String(err?.message || err).slice(0, 180),
      },
    };
  }
}

/**
 * v9.3 Generative Bespoke Scene Engine — Strict SVG Sanitizer, Quality Gate & LLM Art-Director.
 * Zero external deps so it runs identically on Cloudflare Workers & Node.js.
 */
const ALLOWED_SVG_TAGS = new Set([
  "svg", "g", "defs", "lineargradient", "radialgradient", "stop",
  "filter", "fegaussianblur", "femerge", "femergenode", "fedropshadow",
  "path", "circle", "ellipse", "rect", "line", "polyline", "polygon",
  "text", "tspan", "clippath", "mask", "title", "desc",
]);

const DRAWABLE_SVG_TAGS = ["path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "text"];

export function sanitizeCustomSvg(rawSvg = "") {
  let svg = String(rawSvg || "").trim();
  if (!svg) return "";
  // Extract <svg ...>...</svg> block if wrapped in markdown fences or prose
  const fenced = svg.match(/<svg\b[\s\S]*<\/svg>/i);
  if (!fenced) return "";
  svg = fenced[0];

  // Strip dangerous container elements completely
  svg = svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*\/?>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<image\b[^>]*>/gi, "")
    .replace(/<\/image>/gi, "")
    .replace(/<!--([\s\S]*?)-->/g, "");

  // Strip inline event handlers & dangerous URL schemes
  svg = svg
    .replace(/\s+on[a-z0-9_-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (m, val) => {
      const inner = String(val || "").replace(/^["']|["']$/g, "").trim();
      if (inner.startsWith("#")) return m;
      return "";
    })
    .replace(/javascript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "");

  // Enforce allowlisted SVG element names only
  svg = svg.replace(/<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g, (full, tag, attrs) => {
    const low = String(tag).toLowerCase();
    if (!ALLOWED_SVG_TAGS.has(low)) return "";
    // Strip any preserveAspectRatio="... slice" cropping hacks
    const cleanAttrs = String(attrs || "").replace(
      /preserveAspectRatio\s*=\s*("[^"]*slice[^"]*"|'[^']*slice[^']*')/gi,
      'preserveAspectRatio="xMidYMid meet"'
    );
    return full.startsWith("</") ? `</${tag}>` : `<${tag}${cleanAttrs}>`;
  });

  return svg.trim();
}

export function validateCustomSvg(cleanSvg = "") {
  const s = String(cleanSvg || "").trim();
  const reasons = [];
  if (!s || !/^<svg\b/i.test(s) || !/<\/svg>$/i.test(s)) {
    return { valid: false, shape_count: 0, has_gradient: false, has_anim: false, layer_count: 0, reasons: ["missing_svg_root"] };
  }
  let shapeCount = 0;
  for (const tag of DRAWABLE_SVG_TAGS) {
    const m = s.match(new RegExp(`<${tag}\\b`, "gi"));
    if (m) shapeCount += m.length;
  }
  const hasGradient = /<(?:linearGradient|radialGradient)\b/i.test(s);
  const animMatches = s.match(/data-anim\s*=\s*["'](bob|float|pulse|shake|orbit|spin|sway|draw|pop|walk|drift|blink)["']/gi) || [];
  const hasAnim = animMatches.length > 0;
  const layers = ["bg", "mid", "hero", "fx"].filter((id) => new RegExp(`id\s*=\s*["']${id}["']`, "i").test(s));

  if (shapeCount < 8) reasons.push(`too_few_shapes:${shapeCount}<8`);
  if (!hasGradient) reasons.push("missing_defs_gradient");
  if (!hasAnim) reasons.push("missing_data_anim");

  return {
    valid: reasons.length === 0,
    shape_count: shapeCount,
    has_gradient: hasGradient,
    has_anim: hasAnim,
    anim_count: animMatches.length,
    layer_count: layers.length,
    layers,
    reasons,
  };
}

export async function generateSceneSvgWithLLM(env, rawResult, opts = {}) {
  const routerFn = opts.routerFn;
  const aspectRatio = String(opts.aspectRatio || rawResult?.scene_json?.meta?.aspect_ratio || "9:16");
  const style = String(opts.style || rawResult?.scene_json?.meta?.style || "stickman");
  const activeSkills = Array.isArray(opts.activeSkills) ? opts.activeSkills : [];
  const safeClone = rawResult && typeof rawResult === "object" ? JSON.parse(JSON.stringify(rawResult)) : rawResult;
  const scenes = Array.isArray(safeClone?.scene_json?.scenes) ? safeClone.scene_json.scenes : [];

  const isEligible = ["stickman", "stickman-2d", "whiteboard"].includes(style) || opts.force === true;
  if (!isEligible || !routerFn || scenes.length === 0) {
    return {
      result: safeClone,
      custom_svg_meta: { applied: false, generated_count: 0, rejected_count: 0, reason: !isEligible ? "style_not_eligible" : "no_router_or_scenes" },
    };
  }

  const vb = aspectRatio === "16:9" ? "0 0 960 540" : (aspectRatio === "4:5" ? "0 0 576 720" : "0 0 540 960");
  const safeTopRule = aspectRatio === "16:9"
    ? "Keep top 16% (y=0..86) calm/uncluttered for subtitles; frame hero action in y=100..490 across the full 960 width."
    : aspectRatio === "4:5"
      ? "Keep top 18% (y=0..130) calm/uncluttered for subtitles; frame hero action inside y=145..660."
      : "Keep top 20% (y=0..192) calm/uncluttered for subtitles; frame hero action inside y=210..880.";

  const skillDirectives = activeSkills.length > 0
    ? activeSkills.map((id) => {
        if (id === "stickman-video-director") return "- stickman-video-director: Articulated joint stickman posing interacting directly with story props (never floating disconnected figures).";
        if (id === "animation-principles") return "- animation-principles: Stagger motion amplitudes and speeds across layers (slow ambient bg, crisp hero motion, snappy fx accents).";
        if (id === "shot-composition") return "- shot-composition: Vary WS/MS/CU framing across scenes with clear rule-of-thirds focal point.";
        if (id === "color-motion") return "- color-motion: Cohesive 3-color + 1 accent palette with dramatic lighting gradients matching the scene mood.";
        if (id === "diagram-animation") return "- diagram-animation: Use path draw-on (data-anim=\"draw\") for arrows, trajectories, and visual metaphors.";
        return `- ${id}: Honor this skill's visual direction directly in the SVG composition.`;
      }).join("\n")
    : "- Use expressive articulated stickman storytelling with layered atmospheric lighting and crisp visual metaphors.";

  const sysPrompt = `You are an elite 2D motion-graphics Art Director writing bespoke animated inline SVG scenes for StudioFlow AI.
STRICT UNFORGIVING RULES for EVERY scene's "custom_svg":
1. Root tag MUST be <svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"> — NATIVE ${aspectRatio} composition. ZERO cropping, ZERO preserveAspectRatio="... slice".
2. MUST contain <defs> with at least one <linearGradient> or <radialGradient> (dramatic sky/room/lighting mood).
3. MUST organize artwork into EXACTLY 4 semantic depth groups:
   - <g id="bg">...</g> (atmospheric background, horizon, architecture, stars/clouds — thin muted strokes 1-2px)
   - <g id="mid">...</g> (story environment, furniture, ramps, planets, props — medium strokes 3-4px)
   - <g id="hero">...</g> (expressive articulated stickman & focal metaphor — bold strokes 5-7px)
   - <g id="fx">...</g> (glows, sparks, particles, motion arcs, light rays, ZZZs, dust)
4. SAFE TEXT ZONE: ${safeTopRule}
5a. RICH ROLE-DRESSED CHARACTERS (NEVER draw thin bent wire lines for people!): Return a declarative "characters" array per scene using these 12 volumetric costumes: doctor | lawyer | scientist | engineer | astronaut | ancient_egyptian | chef | teacher | business | student | detective | casual. Example: "characters": [{ "role": "doctor", "x": 270, "y": 820, "scale": 1.35, "action": "talk", "mood": "happy", "flip": false }]. 5. ZERO generic canned slides ("✓ vs ✗", boring spinning circle placeholder, plain text card). Draw the ACTUAL concrete story scene described by each narration!
6. UNIFIED MOTION ENGINE HOOKS (givemotion + CharAI + vanta_fx): Tag key elements/groups with:
   - data-boil="true" (givemotion subtle hand-drawn line boil)
   - data-spring="true" (CharAI secondary cloth/hair/prop spring sway)
   - data-beat-pulse="true" (vanta_fx BPM-locked pulse)
   - data-anim using ONLY these modes:
   bob | float | pulse | shake | orbit | spin | sway | draw | pop | walk | drift | blink
   Optional tuning attributes: data-amp (number), data-speed (number), data-origin (e.g. "480 270" for spin/orbit/sway).
7. Active Skills Driving Your Art Direction:
${skillDirectives}
8. Minimum 10 drawable SVG primitives per scene. Clean RTL Arabic labels ONLY if genuinely diegetic (short 1-3 words). NO <script>, NO on* handlers, NO <foreignObject>, NO external URLs.

Return STRICT JSON ONLY with this exact shape:
{
  "scenes": [
    { "id": "s1", "custom_svg": "<svg viewBox=\"${vb}\" xmlns=\"http://www.w3.org/2000/svg\">...</svg>" }
  ]
}`;

  const userPayload = {
    title: safeClone.title || safeClone.scene_json?.meta?.title || "",
    aspect_ratio: aspectRatio,
    viewBox: vb,
    style,
    scenes: scenes.map((s, i) => ({
      id: s.id ?? `s${i + 1}`,
      headline: s.headline || "",
      on_screen: s.on_screen || "",
      narration: s.narration || s.text || "",
      environment: s.environment || "",
      character_action: s.character_action || "",
      props: s.props || [],
      camera_shot: s.camera_shot || "MS",
      lighting_mood: s.lighting_mood || "",
      visual_metaphor: s.visual_metaphor || "",
    })),
  };

  try {
    const resp = await routerFn(env, sysPrompt, JSON.stringify(userPayload), { maxTokens: 8192, temperature: 0.45, role: "code" });
    const parsed = resp?.result && typeof resp.result === "object" ? resp.result : null;
    if (!parsed || !Array.isArray(parsed.scenes)) {
      return {
        result: safeClone,
        custom_svg_meta: { applied: false, generated_count: 0, rejected_count: scenes.length, reason: "invalid_schema", provider: resp?.provider || null, model: resp?.model || null },
      };
    }

    const byId = new Map(parsed.scenes.map((x, idx) => [String(x?.id ?? `s${idx + 1}`), x]));
    let generatedCount = 0;
    let rejectedCount = 0;
    const reports = [];

    scenes.forEach((s, i) => {
      const candidate = byId.get(String(s.id ?? `s${i + 1}`)) || parsed.scenes[i];
      const clean = sanitizeCustomSvg(candidate?.custom_svg || "");
      const check = validateCustomSvg(clean);
      if (check.valid) {
        s.custom_svg = clean;
        generatedCount++;
        reports.push({ id: s.id, ok: true, shapes: check.shape_count, anims: check.anim_count, layers: check.layer_count });
      } else {
        rejectedCount++;
        reports.push({ id: s.id, ok: false, reasons: check.reasons });
      }
    });

    return {
      result: safeClone,
      custom_svg_meta: {
        applied: generatedCount > 0,
        generated_count: generatedCount,
        rejected_count: rejectedCount,
        reports,
        provider: resp?.provider || null,
        model: resp?.model || null,
      },
    };
  } catch (err) {
    return {
      result: safeClone,
      custom_svg_meta: {
        applied: false,
        generated_count: 0,
        rejected_count: scenes.length,
        reason: "scene_svg_error",
        error: String(err?.message || err).slice(0, 180),
      },
    };
  }
}


// v9.5-stickman-flux: Hybrid AI Storyboard Prompt Constants & Helpers (STRICTLY stickman / stickman-2d ONLY)
export const STICKMAN_VISUAL_ANCHOR =
  "Clean 2D editorial cartoon stickman illustration, crisp bold black ink outlines, expressive round white head, dynamic hand-drawn eyebrows and mouth and pose, flat harmonious editorial color palette, warm textured off-white cinematic background, rich detailed story environment and props, rule-of-thirds composition with clean calm upper negative space for subtitles";

export const STORYBOARD_NEGATIVE_PROMPT =
  "strictly NO text, NO letters, NO Arabic words, NO English words, NO captions, NO watermarks, NO logos, NO UI frames, NO speech bubbles with text, NO photo-realism, NO messy sketch clutter, NO cropped heads";

export function isStoryboardStyle(style = "") {
  const s = String(style || "").trim().toLowerCase();
  return s === "stickman" || s === "stickman-2d";
}

export function buildStoryboardImagePrompt(scene = {}, customAnchor = "") {
  const anchor = String(customAnchor || scene?.visual_anchor || STICKMAN_VISUAL_ANCHOR).trim();
  const charAnchor = String(scene?.character_anchor || "").trim();
  const rawPrompt = String(scene?.image_prompt || "").trim();
  const envDesc = String(scene?.environment || "").trim();
  const actionDesc = String(scene?.character_action || "").trim();
  const metaphor = String(scene?.visual_metaphor || "").trim();
  const mood = String(scene?.lighting_mood || "").trim();
  const shot = String(scene?.camera_shot || "MS").trim();
  const props = Array.isArray(scene?.props) ? scene.props.filter(Boolean).slice(0, 5).join(", ") : "";

  const parts = [];
  if (!rawPrompt.toLowerCase().includes("editorial cartoon stickman")) {
    parts.push(anchor);
  }
  if (charAnchor && !rawPrompt.includes(charAnchor)) {
    parts.push(`Character: ${charAnchor}`);
  }
  if (rawPrompt) {
    parts.push(rawPrompt);
  } else {
    const built = [
      shot ? `${shot} shot` : "",
      actionDesc,
      envDesc ? `inside ${envDesc}` : "",
      props ? `with props: ${props}` : "",
      metaphor ? `visual metaphor: ${metaphor}` : "",
      mood ? `${mood} lighting` : "",
    ].filter(Boolean).join(", ");
    if (built) parts.push(built);
  }
  if (!/no text/i.test(rawPrompt)) {
    parts.push(STORYBOARD_NEGATIVE_PROMPT);
  }
  return parts.join(". ").replace(/\.\s*\./g, ".").slice(0, 1800).trim();
}
