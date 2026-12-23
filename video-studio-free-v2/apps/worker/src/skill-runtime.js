import { REGISTRY_SKILLS_INDEX, REGISTRY_SKILL_IDS, REGISTRY_SKILL_MAP } from "./skills-catalog-index.js";
/**
 * StudioFlow AI v8.1 — Unified Executable Skill Runtime Engine.
 * Runs identically in Cloudflare Workers (apps/worker/src/) and Node Renderer (renderer/).
 *
 * Honesty note:
 *   - skills-registry/index.json stores 145 JSON recipe rules + 1 markdown guide
 *     used as prompt guidance / reference catalog.
 *   - THIS module defines the EXECUTABLE runtime skills whose hooks are genuinely
 *     applied by the Master Director, Prompt Builder, Voice Engine, Audio/SFX Synth,
 *     and HTML/SVG/Canvas Renderer.
 */

export const REGISTRY_RECIPE_COUNTS = Object.freeze({
  json_rule_files: 145,
  markdown_style_guides: 1,
  youtube_rules: 11,
  instagram_rules: 13,
  super_skill_unpacked: 46,
  standalone_rules: 75,
});

export const EXECUTABLE_PLATFORM_SKILLS = Object.freeze({
  youtube: {
    id: "youtube",
    name_ar: "يوتيوب (16:9)",
    name_en: "YouTube Longform (16:9)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Open with a 0-15s retention bridge stating stakes and curiosity gap without fluff.",
      "Structure narrative into clear chronological or thematic acts suitable for chapter markers starting at 00:00.",
      "Title and thumbnail concept must complement each other without repeating identical phrasing.",
      "Close with a deliberate summary/reflection beat leaving room for end-screen cards.",
    ],
    platform_rules: {
      aspect_ratio: "16:9",
      width: 1920,
      height: 1080,
      safe_zone: { top_px: 64, bottom_px: 130, side_px: 96, top_pct: 6, bottom_pct: 8, left_pct: 5, right_pct: 5, caption_bottom_pct: 8 },
      hook_window_sec: 15,
      cut_cadence_sec: 5.5,
      loop_ending: false,
      chapter_markers: true,
      end_screen_safe: true,
      caption_bottom_px: 56,
      caption_max_words: 9,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.0, sfx_density: "cinematic" },
    voice_rules: { speed_bias: -0.02, pause_scale: 1.15 },
    companion_skills: ["shot-composition", "soundtrack", "color-motion", "caption-animation"],
  },
  youtube_shorts: {
    id: "youtube_shorts",
    name_ar: "يوتيوب شورتس (9:16)",
    name_en: "YouTube Shorts (9:16)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Pattern-interrupt hook within the first 1.5-3.0 seconds — zero slow intros.",
      "Cut rhythm every 2.5-4.0 seconds with one sharp visual idea per shot.",
      "Design the final line to loop cleanly back into the opening hook.",
    ],
    platform_rules: {
      aspect_ratio: "9:16",
      width: 1080,
      height: 1920,
      safe_zone: { top_px: 192, bottom_px: 442, side_px: 65, top_pct: 10, bottom_pct: 23, left_pct: 6, right_pct: 15, caption_bottom_pct: 23 },
      hook_window_sec: 2.5,
      cut_cadence_sec: 3.2,
      loop_ending: true,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 120,
      caption_max_words: 5,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.05, sfx_density: "punchy" },
    voice_rules: { speed_bias: 0.04, pause_scale: 0.85 },
    companion_skills: ["beat-sync-editing", "kinetic-typography", "caption-animation", "dramatic-sfx"],
  },
  tiktok: {
    id: "tiktok",
    name_ar: "تيك توك (9:16)",
    name_en: "TikTok Vertical (9:16)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Stop the scroll in 1.2-2.5 seconds with a bold visual shock or stark contradiction.",
      "Refresh visual energy every 2.2-3.5 seconds via camera move, map zoom, or kinetic cut.",
      "Bold word-by-word RTL karaoke captions inside vertical UI safe zone (clear of right-side icons and bottom description).",
      "End on a loopable twist or resonant takeaway line.",
    ],
    platform_rules: {
      aspect_ratio: "9:16",
      width: 1080,
      height: 1920,
      safe_zone: { top_px: 211, bottom_px: 499, side_px: 76, top_pct: 11, bottom_pct: 26, left_pct: 6, right_pct: 16, caption_bottom_pct: 26 },
      hook_window_sec: 2.0,
      cut_cadence_sec: 2.8,
      loop_ending: true,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 132,
      caption_max_words: 5,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.08, sfx_density: "punchy" },
    voice_rules: { speed_bias: 0.05, pause_scale: 0.8 },
    companion_skills: ["beat-sync-editing", "kinetic-typography", "caption-animation", "dramatic-sfx"],
  },
  instagram_reels: {
    id: "instagram_reels",
    name_ar: "إنستغرام ريلز (9:16)",
    name_en: "Instagram Reels (9:16)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Reels hook must stop scroll in 1.5-3.0s inside 9:16 safe area (top 140px, bottom 320px).",
      "Clean human pacing — strip AI slop phrasing, keep headlines 2-5 crisp words.",
      "Strong payoff or loopable ending tailored for saves & shares.",
    ],
    platform_rules: {
      aspect_ratio: "9:16",
      width: 1080,
      height: 1920,
      safe_zone: { top_px: 230, bottom_px: 461, side_px: 65, top_pct: 12, bottom_pct: 24, left_pct: 6, right_pct: 15, caption_bottom_pct: 24 },
      hook_window_sec: 2.5,
      cut_cadence_sec: 3.3,
      loop_ending: true,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 118,
      caption_max_words: 5,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.04, sfx_density: "balanced" },
    voice_rules: { speed_bias: 0.02, pause_scale: 0.9 },
    companion_skills: ["shot-composition", "kinetic-typography", "caption-animation", "color-motion"],
  },
  instagram_feed: {
    id: "instagram_feed",
    name_ar: "إنستغرام بوست (4:5)",
    name_en: "Instagram Feed (4:5)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Optimize visual hierarchy for 4:5 editorial framing — bold focal card/photo with concise Arabic copy.",
      "Prioritize save-worthy information density and calm readable cadence.",
    ],
    platform_rules: {
      aspect_ratio: "4:5",
      width: 1080,
      height: 1350,
      safe_zone: { top_px: 81, bottom_px: 135, side_px: 54, top_pct: 6, bottom_pct: 10, left_pct: 5, right_pct: 5, caption_bottom_pct: 10 },
      hook_window_sec: 3.0,
      cut_cadence_sec: 4.5,
      loop_ending: false,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 72,
      caption_max_words: 6,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 0.96, sfx_density: "subtle" },
    voice_rules: { speed_bias: 0.0, pause_scale: 1.0 },
    companion_skills: ["shot-composition", "color-motion", "caption-animation"],
  },
  facebook_reels: {
    id: "facebook_reels",
    name_ar: "فيسبوك ريلز (9:16)",
    name_en: "Facebook Reels (9:16)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Open with a clear visual hook inside the first 1.5-3.0 seconds tailored for broad mobile scrolling.",
      "Keep headlines punchy and legible inside Facebook Reels safe zones (clear of header, bottom caption, and right action rail).",
      "Close with a clean payoff or loopable beat encouraging shares and comments.",
    ],
    platform_rules: {
      aspect_ratio: "9:16",
      width: 1080,
      height: 1920,
      safe_zone: { top_px: 230, bottom_px: 461, side_px: 65, top_pct: 12, bottom_pct: 24, left_pct: 6, right_pct: 15, caption_bottom_pct: 24 },
      hook_window_sec: 2.5,
      cut_cadence_sec: 3.4,
      loop_ending: true,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 118,
      caption_max_words: 5,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.03, sfx_density: "balanced" },
    voice_rules: { speed_bias: 0.02, pause_scale: 0.9 },
    companion_skills: ["shot-composition", "kinetic-typography", "caption-animation", "color-motion"],
  },
  facebook_feed: {
    id: "facebook_feed",
    name_ar: "فيسبوك بوست (4:5)",
    name_en: "Facebook Feed (4:5)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Optimize framing for clean 4:5 mobile Facebook feed autoplay with instant visual clarity.",
      "Keep high-contrast RTL captions concise so the message works with or without sound.",
    ],
    platform_rules: {
      aspect_ratio: "4:5",
      width: 1080,
      height: 1350,
      safe_zone: { top_px: 81, bottom_px: 135, side_px: 54, top_pct: 6, bottom_pct: 10, left_pct: 5, right_pct: 5, caption_bottom_pct: 10 },
      hook_window_sec: 3.0,
      cut_cadence_sec: 4.5,
      loop_ending: false,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 70,
      caption_max_words: 6,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 0.98, sfx_density: "subtle" },
    voice_rules: { speed_bias: 0.0, pause_scale: 1.0 },
    companion_skills: ["shot-composition", "color-motion", "caption-animation"],
  },
  linkedin: {
    id: "linkedin",
    name_ar: "لينكدإن (4:5)",
    name_en: "LinkedIn Video (4:5)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Open with a sharp insight, metric, or counterintuitive contrast — zero clickbait hype.",
      "Close with an open thoughtful takeaway suitable for professional discussion.",
    ],
    platform_rules: {
      aspect_ratio: "4:5",
      width: 1080,
      height: 1350,
      safe_zone: { top_px: 81, bottom_px: 135, side_px: 65, top_pct: 6, bottom_pct: 10, left_pct: 6, right_pct: 6, caption_bottom_pct: 10 },
      hook_window_sec: 3.5,
      cut_cadence_sec: 4.8,
      loop_ending: false,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 70,
      caption_max_words: 7,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 0.9, sfx_density: "subtle" },
    voice_rules: { speed_bias: -0.02, pause_scale: 1.05 },
    companion_skills: ["shot-composition", "chart-animation", "caption-animation"],
  },
  x_twitter: {
    id: "x_twitter",
    name_ar: "إكس / تويتر (16:9)",
    name_en: "X / Twitter (16:9)",
    category: "platform",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Lead with the single most surprising fact or image in the opening 2 seconds.",
      "Compact, punchy, shareable pacing with crisp high-contrast subtitles for muted autoplay.",
    ],
    platform_rules: {
      aspect_ratio: "16:9",
      width: 1920,
      height: 1080,
      safe_zone: { top_px: 65, bottom_px: 108, side_px: 115, top_pct: 6, bottom_pct: 10, left_pct: 6, right_pct: 6, caption_bottom_pct: 10 },
      hook_window_sec: 2.0,
      cut_cadence_sec: 3.8,
      loop_ending: false,
      chapter_markers: false,
      end_screen_safe: false,
      caption_bottom_px: 52,
      caption_max_words: 8,
      loudness_lufs: -14,
    },
    audio_rules: { music_gain_scale: 1.0, sfx_density: "balanced" },
    voice_rules: { speed_bias: 0.02, pause_scale: 0.95 },
    companion_skills: ["kinetic-typography", "caption-animation", "soundtrack"],
  },
});

export const EXECUTABLE_CRAFT_SKILLS = Object.freeze({
  "master-director": {
    id: "master-director",
    name_ar: "المخرج الرئيسي",
    name_en: "Master Director",
    category: "director",
    execution_layer: "runtime_engine",
    prompt_rules: [
      "Think like a cinema director: every scene must earn its frame with a distinct visual_mode, emotional beat, camera move, and sound cue.",
      "Never repeat spoken narration verbatim as a title card — keep headlines 2-5 visual words.",
    ],
    visual_rules: { anti_repeat_headline: true, forbid_stage_directions_onscreen: true },
    audio_rules: { dynamic_envelope: true },
    voice_rules: { per_scene_emotion: true },
  },
  "vox-explainer": {
    id: "vox-explainer",
    name_ar: "أسلوب فوكس الوثائقي",
    name_en: "Vox Documentary Grammar",
    category: "visual",
    execution_layer: "runtime_engine",
    visual_rules: { layout: "editorial_collage", grain: 0.14, vignette: 0.42, allow_dossier: true, allow_timeline: true },
    audio_rules: { preferred_sfx: ["paper_tear", "typewriter", "camera_shutter"] },
  },
  "map-animation": {
    id: "map-animation",
    name_ar: "خرائط ومسارات متحركة",
    name_en: "Animated Strategic Maps",
    category: "motion",
    execution_layer: "runtime_engine",
    visual_rules: { visual_modes: ["vox_map"], camera_moves: ["push_in", "pan_left", "pan_right"] },
    audio_rules: { preferred_sfx: ["whoosh", "riser"] },
  },
  "archival-ken-burns": {
    id: "archival-ken-burns",
    name_ar: "أرشيف سينمائي كين بيرنز",
    name_en: "Archival Ken Burns Motion",
    category: "visual",
    execution_layer: "runtime_engine",
    visual_rules: { visual_modes: ["archival_photo", "archival_video"], grade: "archival_slate", grain: 0.18, vignette: 0.48 },
    audio_rules: { preferred_sfx: ["camera_shutter", "distant_artillery", "boom"] },
  },
  "kinetic-typography": {
    id: "kinetic-typography",
    name_ar: "تايبوغرافي حركي",
    name_en: "Kinetic Typography",
    category: "motion",
    execution_layer: "runtime_engine",
    visual_rules: { visual_modes: ["kinetic_quote", "keynote_hero"], allowed_transitions: ["flash_cut", "zoom_cut", "whip_pan"] },
    audio_rules: { preferred_sfx: ["whoosh", "pop", "boom"] },
  },
  "chart-animation": {
    id: "chart-animation",
    name_ar: "رسوم وبيانات متحركة",
    name_en: "Animated Data Charts",
    category: "visual",
    execution_layer: "runtime_engine",
    visual_rules: { visual_modes: ["data_chart"], allowed_transitions: ["crossfade", "hard_cut"] },
    audio_rules: { preferred_sfx: ["pop", "typewriter"] },
  },
  "whiteboard-animation": {
    id: "whiteboard-animation",
    name_ar: "سبورة بيضاء رسم حي",
    name_en: "Whiteboard Stroke Draw-On",
    category: "visual",
    execution_layer: "runtime_engine",
    visual_rules: { visual_modes: ["whiteboard_draw"], grade: "warm_paper", grain: 0.04, vignette: 0.08 },
    audio_rules: { preferred_sfx: ["pop", "paper_tear"] },
  },
  "color-motion": {
    id: "color-motion",
    name_ar: "تدرج لوني سينمائي",
    name_en: "Cinematic Color Grading",
    category: "visual",
    execution_layer: "runtime_engine",
    visual_rules: { perceptual_grade: true, vignette: 0.35 },
  },
  "shot-composition": {
    id: "shot-composition",
    name_ar: "تكوين اللقطة والمناطق الآمنة",
    name_en: "Shot Composition & Safe Zones",
    category: "motion",
    execution_layer: "runtime_engine",
    visual_rules: { honor_safe_zone: true, focal_hierarchy: true },
  },
  "beat-sync-editing": {
    id: "beat-sync-editing",
    name_ar: "مونتاج متزامن مع الإيقاع",
    name_en: "Beat-Sync Editing & Transitions",
    category: "motion",
    execution_layer: "runtime_engine",
    visual_rules: { allowed_transitions: ["hard_cut", "flash_cut", "whip_pan", "zoom_cut", "crossfade", "dip_black"] },
  },
  "caption-animation": {
    id: "caption-animation",
    name_ar: "ترجمة كاريوكي متحركة",
    name_en: "Word-Level Karaoke Captions",
    category: "caption",
    execution_layer: "runtime_engine",
    visual_rules: { rtl_karaoke: true, single_caption_bar: true },
  },
  soundtrack: {
    id: "soundtrack",
    name_ar: "موسيقى ديناميكية متفاعلة",
    name_en: "Dynamic Music Score Curves",
    category: "audio",
    execution_layer: "runtime_engine",
    audio_rules: { supported_curves: ["swell", "drop_silence", "tension_build", "soft_bed", "climax_peak", "fade_out"] },
  },
  "dramatic-sfx": {
    id: "dramatic-sfx",
    name_ar: "مؤثرات صوتية درامية",
    name_en: "Synthesized Cinematic SFX",
    category: "audio",
    execution_layer: "runtime_engine",
    audio_rules: {
      supported_sfx: [
        "boom", "explosion", "distant_artillery", "whoosh", "riser",
        "heartbeat", "typewriter", "camera_shutter", "paper_tear",
        "glitch", "pop", "silence_hit",
      ],
    },
  },
  "voice-director": {
    id: "voice-director",
    name_ar: "مخرج الأداء الصوتي",
    name_en: "Per-Scene Voice Direction",
    category: "voice",
    execution_layer: "runtime_engine",
    voice_rules: {
      emotions: ["solemn", "tense", "urgent", "sad", "excited", "dramatic", "reflective", "whisper", "sarcastic", "neutral"],
      speed_range: [0.85, 1.18],
    },
  },
});

export const EXECUTABLE_STYLE_SKILLS = Object.freeze({
  documentary: {
    id: "documentary",
    name_ar: "ميني-دوكيومنتري سينمائي",
    name_en: "Cinematic Documentary",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "documentary",
    default_music_mood: "documentary_drone",
    default_bpm: 84,
    grade: "archival_slate",
    grain: 0.16,
    vignette: 0.45,
    voice_defaults: { dialect: "ms", archetype: "doc", narrator_label_ar: "الراوي الوثائقي" },
    skill_stack: ["vox-explainer", "archival-ken-burns", "map-animation", "kinetic-typography", "soundtrack", "dramatic-sfx", "color-motion", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["archival_video", "archival_photo", "vox_map", "whiteboard_draw", "timeline_ribbon", "dossier_clipping", "kinetic_quote"],
    prompt_rules: [
      "STRICT Modern Standard Arabic (الفصحى الوثائقية الرصينة) — NEVER Egyptian colloquialisms (no فـ 1941, ده, دي, اللي, كده, عشان).",
      "Alternating visual grammar: archival photo -> strategic map -> timeline/dossier -> shock quote -> solemn aftermath.",
    ],
  },
  "vox-map": {
    id: "vox-map",
    name_ar: "خرائط فوكس وثائقية",
    name_en: "Vox Map Explainer",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "vox-map",
    default_music_mood: "dramatic_tension",
    default_bpm: 96,
    grade: "vox_paper_dark",
    grain: 0.14,
    vignette: 0.36,
    voice_defaults: { dialect: "ms", archetype: "doc", narrator_label_ar: "الراوي الوثائقي" },
    skill_stack: ["vox-explainer", "map-animation", "archival-ken-burns", "kinetic-typography", "soundtrack", "dramatic-sfx", "beat-sync-editing", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["vox_map", "archival_photo", "timeline_ribbon", "dossier_clipping", "kinetic_quote"],
    prompt_rules: ["Lead with geographic context, routes, borders, and crisp dated labels in clear MSA."],
  },
  "parallax-depth-3d": {
    id: "parallax-depth-3d",
    name_ar: "عمق بارالاكس 3D",
    name_en: "3D Parallax Documentary",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "documentary",
    default_music_mood: "documentary_drone",
    default_bpm: 88,
    grade: "cinematic_slate",
    grain: 0.12,
    vignette: 0.42,
    voice_defaults: { dialect: "ms", archetype: "doc", narrator_label_ar: "الراوي الوثائقي" },
    skill_stack: ["archival-ken-burns", "vox-explainer", "color-motion", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["archival_photo", "vox_map", "timeline_ribbon", "kinetic_quote"],
  },
  "data-race": {
    id: "data-race",
    name_ar: "سباق بيانات / إنفوجرافيك",
    name_en: "Data Race / Infographic",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "data-race",
    default_music_mood: "tech_pulse",
    default_bpm: 112,
    grade: "crisp_slate",
    grain: 0.03,
    vignette: 0.2,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "تحليل البيانات" },
    skill_stack: ["chart-animation", "kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["data_chart", "kinetic_quote", "timeline_ribbon"],
  },
  "swiss-editorial": {
    id: "swiss-editorial",
    name_ar: "تحريري سويسري / أبحاث",
    name_en: "Swiss Editorial Research",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "swiss-editorial",
    default_music_mood: "ambient_minimal",
    default_bpm: 94,
    grade: "swiss_grid",
    grain: 0.02,
    vignette: 0.12,
    voice_defaults: { dialect: "ms", archetype: "teach", narrator_label_ar: "التقرير التحريري" },
    skill_stack: ["chart-animation", "kinetic-typography", "color-motion", "soundtrack", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["dossier_clipping", "data_chart", "kinetic_quote", "timeline_ribbon"],
  },
  whiteboard: {
    id: "whiteboard",
    name_ar: "سبورة بيضاء رسم حي",
    name_en: "Whiteboard Draw-On",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "whiteboard",
    default_music_mood: "lofi_warm",
    default_bpm: 96,
    grade: "warm_paper",
    grain: 0.03,
    vignette: 0.05,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "الشرح التوضيحي" },
    skill_stack: ["whiteboard-animation", "kinetic-typography", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["whiteboard_draw", "kinetic_quote", "data_chart"],
  },
  stickman: {
    id: "stickman",
    name_ar: "إكسبلينر Stickman",
    name_en: "Stickman Explainer",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "whiteboard",
    default_music_mood: "lofi_warm",
    default_bpm: 108,
    grade: "warm_paper",
    grain: 0.03,
    vignette: 0.05,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "الشرح التوضيحي" },
    skill_stack: ["whiteboard-animation", "beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["whiteboard_draw", "kinetic_quote"],
  },
  "8bit": {
    id: "8bit",
    name_ar: "8-bit طبي / علمي",
    name_en: "8-bit Medical/Science",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "8bit",
    default_music_mood: "chiptune_8bit",
    default_bpm: 128,
    grade: "retro_pixel",
    grain: 0.06,
    vignette: 0.25,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "الشرح العلمي" },
    skill_stack: ["kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["pixel_8bit", "data_chart", "kinetic_quote"],
  },
  "ascii-terminal": {
    id: "ascii-terminal",
    name_ar: "تيرمينال ASCII / تقني",
    name_en: "ASCII Terminal Hacker",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "ascii-terminal",
    default_music_mood: "tech_pulse",
    default_bpm: 118,
    grade: "crt_green",
    grain: 0.1,
    vignette: 0.35,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "النظام" },
    skill_stack: ["kinetic-typography", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["ascii_terminal", "data_chart", "kinetic_quote"],
  },
  "dark-comedy": {
    id: "dark-comedy",
    name_ar: "كوميديا مصرية دارك-كوميك",
    name_en: "Egyptian Dark Comedy",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: false,
    visual_engine: "dark-comedy",
    default_music_mood: "upbeat_funk",
    default_bpm: 116,
    grade: "vivid_comic",
    grain: 0.04,
    vignette: 0.24,
    voice_defaults: { dialect: "eg", archetype: "comedy", narrator_label_ar: "الموقف الكوميدي" },
    skill_stack: ["kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["comedy_duo", "kinetic_quote", "chat_thread"],
  },
  "chat-story": {
    id: "chat-story",
    name_ar: "قصة شات / رسائل",
    name_en: "Chat Story / Fake Text",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: false,
    visual_engine: "chat-story",
    default_music_mood: "lofi_warm",
    default_bpm: 100,
    grade: "mobile_ui",
    grain: 0.02,
    vignette: 0.16,
    voice_defaults: { dialect: "eg", archetype: "story", narrator_label_ar: "محادثة" },
    skill_stack: ["beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["chat_thread", "kinetic_quote"],
  },
  "podcast-studio": {
    id: "podcast-studio",
    name_ar: "استوديو بودكاست حواري",
    name_en: "Podcast Studio",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: false,
    visual_engine: "podcast-studio",
    default_music_mood: "lofi_warm",
    default_bpm: 90,
    grade: "studio_warm",
    grain: 0.04,
    vignette: 0.3,
    voice_defaults: { dialect: "eg", archetype: "host", narrator_label_ar: "البودكاست" },
    skill_stack: ["shot-composition", "color-motion", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["podcast_stage", "kinetic_quote"],
  },
  "debate-split": {
    id: "debate-split",
    name_ar: "مناظرة بشاشة منقسمة",
    name_en: "Split-Screen Debate",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: false,
    visual_engine: "debate-split",
    default_music_mood: "dramatic_tension",
    default_bpm: 102,
    grade: "debate_contrast",
    grain: 0.04,
    vignette: 0.28,
    voice_defaults: { dialect: "eg", archetype: "host", narrator_label_ar: "المناظرة" },
    skill_stack: ["shot-composition", "beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
    allowed_visual_modes: ["split_debate", "kinetic_quote", "data_chart"],
  },
  "kinetic-promo": {
    id: "kinetic-promo",
    name_ar: "برومو حركي / إطلاق منتج",
    name_en: "Kinetic Promo / Launch",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "kinetic-promo",
    default_music_mood: "tech_pulse",
    default_bpm: 124,
    grade: "modern_contrast",
    grain: 0.03,
    vignette: 0.24,
    voice_defaults: { dialect: "eg", archetype: "promo", narrator_label_ar: "العرض" },
    skill_stack: ["kinetic-typography", "beat-sync-editing", "color-motion", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["keynote_hero", "kinetic_quote", "data_chart"],
  },
  "apple-launch": {
    id: "apple-launch",
    name_ar: "إطلاق ستايل Apple",
    name_en: "Apple Keynote Launch",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "apple-launch",
    default_music_mood: "tech_pulse",
    default_bpm: 108,
    grade: "glass_keynote",
    grain: 0.02,
    vignette: 0.2,
    voice_defaults: { dialect: "ms", archetype: "teach", narrator_label_ar: "العرض التقديمي" },
    skill_stack: ["kinetic-typography", "color-motion", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["keynote_hero", "kinetic_quote", "data_chart"],
  },
  glassmorphism: {
    id: "glassmorphism",
    name_ar: "تصميم زجاجي حديث",
    name_en: "Glassmorphism Keynote",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "apple-launch",
    default_music_mood: "tech_pulse",
    default_bpm: 110,
    grade: "glass_keynote",
    grain: 0.02,
    vignette: 0.2,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "الشرح" },
    skill_stack: ["kinetic-typography", "color-motion", "soundtrack", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["keynote_hero", "kinetic_quote", "data_chart"],
  },
  "manim-math": {
    id: "manim-math",
    name_ar: "Manim رياضيات وعلوم",
    name_en: "Manim Math/Science",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "data-race",
    default_music_mood: "ambient_minimal",
    default_bpm: 90,
    grade: "deep_math",
    grain: 0.02,
    vignette: 0.22,
    voice_defaults: { dialect: "ms", archetype: "teach", narrator_label_ar: "الشرح العلمي" },
    skill_stack: ["chart-animation", "whiteboard-animation", "soundtrack", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["data_chart", "whiteboard_draw", "kinetic_quote"],
  },
  audiogram: {
    id: "audiogram",
    name_ar: "أوديوغرام بودكاست",
    name_en: "Podcast Audiogram",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: false,
    visual_engine: "podcast-studio",
    default_music_mood: "lofi_warm",
    default_bpm: 92,
    grade: "studio_warm",
    grain: 0.03,
    vignette: 0.26,
    voice_defaults: { dialect: "eg", archetype: "host", narrator_label_ar: "مقطع صوتي" },
    skill_stack: ["soundtrack", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["podcast_stage", "kinetic_quote"],
  },
  shotcraft: {
    id: "shotcraft",
    name_ar: "فيديو منتجات Shotcraft",
    name_en: "Product Video Shotcraft",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "kinetic-promo",
    default_music_mood: "tech_pulse",
    default_bpm: 122,
    grade: "modern_contrast",
    grain: 0.03,
    vignette: 0.24,
    voice_defaults: { dialect: "eg", archetype: "promo", narrator_label_ar: "العرض" },
    skill_stack: ["kinetic-typography", "beat-sync-editing", "color-motion", "soundtrack", "dramatic-sfx", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["keynote_hero", "kinetic_quote", "data_chart"],
  },
  custom: {
    id: "custom",
    name_ar: "ستايل مخصص",
    name_en: "Custom Style",
    category: "style",
    execution_layer: "runtime_engine",
    solo_only: true,
    visual_engine: "kinetic-promo",
    default_music_mood: "ambient_minimal",
    default_bpm: 108,
    grade: "modern_contrast",
    grain: 0.04,
    vignette: 0.24,
    voice_defaults: { dialect: "eg", archetype: "teach", narrator_label_ar: "الراوي" },
    skill_stack: ["kinetic-typography", "soundtrack", "caption-animation", "shot-composition", "voice-director"],
    allowed_visual_modes: ["keynote_hero", "kinetic_quote", "data_chart", "archival_photo"],
  },
});

export function normalizePlatformId(platform = "", aspectRatio = "") {
  const p = String(platform || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (p === "youtube" || p === "yt" || p === "youtube_long" || p === "youtube_longform") return "youtube";
  if (p === "youtube_shorts" || p === "shorts" || p === "yt_shorts") return "youtube_shorts";
  if (p === "tiktok" || p === "tt") return "tiktok";
  if (p === "instagram_reels" || p === "reels" || p === "instagram" || p === "ig" || p === "ig_reels") return "instagram_reels";
  if (p === "instagram_feed" || p === "ig_feed" || p === "feed" || p === "post") return "instagram_feed";
  if (p === "facebook_reels" || p === "fb_reels" || p === "fbreels") return "facebook_reels";
  if (p === "facebook_feed" || p === "fb_feed" || p === "facebook" || p === "fb" || p === "fb_post") return "facebook_feed";
  if (p === "linkedin" || p === "li") return "linkedin";
  if (p === "x" || p === "twitter" || p === "x_twitter") return "x_twitter";
  if (aspectRatio === "16:9") return "youtube";
  if (aspectRatio === "4:5") return "instagram_feed";
  return "instagram_reels";
}

export function resolveStyleSkill(styleId = "documentary") {
  const key = String(styleId || "documentary").toLowerCase().trim();
  if (EXECUTABLE_STYLE_SKILLS[key]) return EXECUTABLE_STYLE_SKILLS[key];
  if (key.includes("doc") || key.includes("history")) return EXECUTABLE_STYLE_SKILLS.documentary;
  if (key.includes("vox") || key.includes("map")) return EXECUTABLE_STYLE_SKILLS["vox-map"];
  if (key.includes("data") || key.includes("chart")) return EXECUTABLE_STYLE_SKILLS["data-race"];
  if (key.includes("swiss") || key.includes("editorial")) return EXECUTABLE_STYLE_SKILLS["swiss-editorial"];
  if (key.includes("whiteboard")) return EXECUTABLE_STYLE_SKILLS.whiteboard;
  if (key.includes("stick")) return EXECUTABLE_STYLE_SKILLS.stickman;
  if (key.includes("8bit") || key.includes("pixel")) return EXECUTABLE_STYLE_SKILLS["8bit"];
  if (key.includes("ascii") || key.includes("terminal")) return EXECUTABLE_STYLE_SKILLS["ascii-terminal"];
  if (key.includes("comedy")) return EXECUTABLE_STYLE_SKILLS["dark-comedy"];
  if (key.includes("chat")) return EXECUTABLE_STYLE_SKILLS["chat-story"];
  if (key.includes("podcast")) return EXECUTABLE_STYLE_SKILLS["podcast-studio"];
  if (key.includes("debate")) return EXECUTABLE_STYLE_SKILLS["debate-split"];
  if (key.includes("apple") || key.includes("keynote")) return EXECUTABLE_STYLE_SKILLS["apple-launch"];
  if (key.includes("glass")) return EXECUTABLE_STYLE_SKILLS.glassmorphism;
  if (key.includes("manim") || key.includes("math")) return EXECUTABLE_STYLE_SKILLS["manim-math"];
  if (key.includes("audio")) return EXECUTABLE_STYLE_SKILLS.audiogram;
  if (key.includes("shotcraft")) return EXECUTABLE_STYLE_SKILLS.shotcraft;
  return EXECUTABLE_STYLE_SKILLS.custom;
}

export function resolveExecutableStack({ platform = "instagram_reels", style = "documentary", aspect_ratio = "", prompt = "", custom_style = "", music_mood = "", bpm = 0, sfx_intensity = "", rhythm = "balanced" } = {}) {
  const platformId = normalizePlatformId(platform, aspect_ratio);
  const platformSkill = EXECUTABLE_PLATFORM_SKILLS[platformId] || EXECUTABLE_PLATFORM_SKILLS.instagram_reels;
  const styleSkill = resolveStyleSkill(style);

  const dynamicEntries = resolveActiveSkills({
    style: style || styleSkill.id,
    prompt,
    custom_style,
    platform: platformId,
    aspect_ratio,
    music_mood: music_mood || styleSkill.default_music_mood,
    bpm: bpm || styleSkill.default_bpm,
    sfx_intensity,
    rhythm,
  });
  const dynamicById = Object.fromEntries(dynamicEntries.map((d) => [d.id, d]));
  const skillIds = Array.from(new Set([
    "master-director",
    platformSkill.id,
    styleSkill.id,
    ...dynamicEntries.map((d) => d.id),
    ...(styleSkill.skill_stack || []),
    ...(platformSkill.companion_skills || []),
  ]));

  const activeSkills = skillIds.map((id) => {
    if (id === platformSkill.id) {
      return {
        id,
        name_ar: platformSkill.name_ar,
        name_en: platformSkill.name_en,
        category: "platform",
        execution_layer: "runtime_engine",
        reason: `Enforces ${platformSkill.platform_rules.aspect_ratio} framing, safe zones, hook timing (${platformSkill.platform_rules.hook_window_sec}s), and ${platformSkill.platform_rules.loop_ending ? "loop ending" : "structured outro"}.`,
      };
    }
    if (id === styleSkill.id) {
      return {
        id,
        name_ar: styleSkill.name_ar,
        name_en: styleSkill.name_en,
        category: "style",
        execution_layer: "runtime_engine",
        reason: `Primary visual engine (${styleSkill.visual_engine}), ${styleSkill.grade} grade, and ${styleSkill.default_music_mood} score at ${styleSkill.default_bpm} BPM.`,
      };
    }
    const craft = EXECUTABLE_CRAFT_SKILLS[id] || { id, name_ar: id, name_en: id, category: dynamicById[id]?.source || "craft", execution_layer: "runtime_engine" };
    const dyn = dynamicById[id];
    return {
      id: craft.id,
      name_ar: craft.name_ar,
      name_en: craft.name_en,
      category: dyn?.source || craft.category,
      source: dyn?.source || craft.category || "craft",
      hook_target: dyn?.hook_target || "runtime",
      execution_layer: craft.execution_layer,
      reason: dyn?.rule_summary || (
        craft.id === "master-director"
          ? "Orchestrates visual modes, emotional arc, voice direction, music curves, and SFX cues across every scene."
          : craft.id === "soundtrack"
          ? "Synthesizes dynamic stereo music bed with per-scene swell/drop/tension envelopes."
          : craft.id === "dramatic-sfx"
          ? "Synthesizes and mixes 12 cinematic PCM SFX cues timed to Director offsets."
          : craft.id === "voice-director"
          ? "Applies per-scene emotion, speed, energy, volume_db, and pause padding to TTS."
          : `Active ${craft.category} hook wired into prompt & renderer runtime.`
      ),
    };
  });

  const promptRules = [
    ...EXECUTABLE_CRAFT_SKILLS["master-director"].prompt_rules,
    ...(platformSkill.prompt_rules || []),
    ...(styleSkill.prompt_rules || []),
    ...dynamicEntries.filter((d) => d.source === "idea" || d.source === "platform" || d.source === "audio").map((d) => `[${d.id} (${d.source})]: ${d.rule_summary}`),
  ];

  return {
    platformSkill,
    styleSkill,
    activeSkills,
    dynamicSkills: dynamicEntries,
    skillSources: Object.fromEntries(activeSkills.map((s) => [s.id, s.source || s.category || "runtime"])),
    skillReasons: Object.fromEntries(activeSkills.map((s) => [s.id, s.reason || ""])),
    promptRules,
    registryCounts: REGISTRY_RECIPE_COUNTS,
    executableCount: {
      platforms: Object.keys(EXECUTABLE_PLATFORM_SKILLS).length,
      styles: Object.keys(EXECUTABLE_STYLE_SKILLS).length,
      craft: Object.keys(EXECUTABLE_CRAFT_SKILLS).length,
    },
  };
}


// =========================================================================
// v8.4 — 4-LAYER DYNAMIC EXECUTABLE SKILL STACK
// =========================================================================
export const TOPIC_SKILL_MATCHERS = Object.freeze([
  {
    id: "stickman-video-director",
    re: /(ستيكمان|ستيك\s*مان|ستك\s*مان|رجل\s*عصا|شخصية\s*خطية|stickman|stick\s*man|stick\s*figure)/i,
    hook_target: "visual",
    rule_summary: "Draw expressive 2D stickman characters with clean line-art staging, clear pose transitions, and visual metaphors.",
    extra: ["whiteboard-animation"],
  },
  {
    id: "explainer-video",
    re: /(كيمياء|مخ|دماغ|عقل|أحياء|علم|فيزياء|طب|شرح|بيشرح|تشرح|توضيح|كيف|لماذا|brain|chemistry|mind|neuro|biology|science|physics|medical|explain|how\s+it\s+works|why\s+does)/i,
    hook_target: "prompt",
    rule_summary: "Structure narration into a clear concept → visual metaphor → mechanism → payoff explainer arc.",
    extra: ["diagram-animation", "animated-infographic"],
  },
  {
    id: "diagram-animation",
    re: /(كيمياء|مخ|دماغ|عقل|دورة|تفاعل|مخطط|آلية|هيكل|شبكة|flow|diagram|architecture|process|cycle|neuron|brain|chemistry|mind|neuro)/i,
    hook_target: "visual",
    rule_summary: "Reveal cause-and-effect steps progressively using animated SVG connectors, nodes, and directional arrows.",
  },
  {
    id: "manim",
    re: /(معادلة|معادلات|رياضيات|جبر|تفاضل|تكامل|قانون|فيزياء|equation|formula|math|calculus|algebra|theorem)/i,
    hook_target: "visual",
    rule_summary: "Render crisp mathematical formulas, plotted axes, and step-by-step derivations.",
  },
  {
    id: "map-animation",
    re: /(خريطة|خرائط|دولة|دول|حرب|غزو|اجتياح|مسار|حدود|جبهة|أوروبا|بولندا|باريس|برلين|مصر|map|country|war|invasion|route|border|front|europe|poland|berlin|paris)/i,
    hook_target: "visual",
    rule_summary: "Animate geographic map routes, borders, arrows, and pin callouts synced to narration beats.",
    extra: ["vox-explainer"],
  },
  {
    id: "chart-animation",
    re: /(إحصائيات|احصائيات|نسبة|ترتيب|بيانات|مبيعات|أرقام|مقارنة|نمو|chart|stats|ranking|percent|growth|data|metric|numbers)/i,
    hook_target: "visual",
    rule_summary: "Animate data bars, counters, and comparative rankings with readable numeric callouts.",
    extra: ["data-report"],
  },
  {
    id: "vox-explainer",
    re: /(تاريخ|وثائقي|أرشيف|حرب\s*عالمية|1939|1941|1944|1945|history|documentary|archive|wwii|ww2)/i,
    hook_target: "visual",
    rule_summary: "Combine archival clippings, bold editorial typography, subtle grain, and documentary pacing.",
    extra: ["color-motion"],
  },
  {
    id: "text-message-animation",
    re: /(محادثة|رسائل|رسالة|واتساب|شات|تيكست|chat|message|whatsapp|dm|sms|texting)/i,
    hook_target: "visual",
    rule_summary: "Stage realistic message bubbles with typing indicators, timestamps, and crisp turn-taking.",
  },
  {
    id: "audiogram",
    re: /(بودكاست|مقابلة|حوار|مايك|راديو|صوت\s*فقط|podcast|interview|mic|radio|waveform)/i,
    hook_target: "audio",
    rule_summary: "Render reactive frequency bars / waveform rings centered around speaker metadata and captions.",
  },
  {
    id: "8-bit-orbit-video-template",
    re: /(بيكسل|ريترو|ألعاب|العاب|8\s*بت|أركيد|8bit|8-bit|pixel|retro|game|arcade)/i,
    hook_target: "visual",
    rule_summary: "Apply pixel-grid aesthetics, crisp stepped motion, retro palettes, and chiptune accents.",
  },
  {
    id: "ascii-animation",
    re: /(تيرمينال|كود|برمجة|هاكر|سطر\s*أوامر|ascii|terminal|cli|hacker|code|programming)/i,
    hook_target: "visual",
    rule_summary: "Use monospace terminal framing, green/amber CRT scanlines, and typewriter text reveals.",
  },
  {
    id: "countdown-video",
    re: /(عد\s*تنازلي|مؤقت|إطلاق|باقي|countdown|timer|launch)/i,
    hook_target: "director",
    rule_summary: "Drive urgency with frame-accurate numeric countdown beats and escalating audio hits.",
  },
  {
    id: "whiteboard-animation",
    re: /(سبورة|بورد|رسم|قلم|اسكتش|whiteboard|board|draw|sketch|doodle)/i,
    hook_target: "visual",
    rule_summary: "Animate hand-drawn stroke reveals on warm paper/board backgrounds with high-contrast markers.",
  },
  {
    id: "logo-animation",
    re: /(براند|لوجو|شعار|هوية\s*بصرية|logo|brand|identity)/i,
    hook_target: "visual",
    rule_summary: "Feature crisp brand mark reveals, cohesive color tokens, and clean outro lockups.",
    extra: ["brand-motion-guidelines"],
  },
  {
    id: "isometric-animation",
    re: /(ثلاثي\s*الأبعاد|أيزومتريك|ايزومتريك|عمق|مجسم|3d|isometric|depth|layers)/i,
    hook_target: "visual",
    rule_summary: "Stage exploded isometric layers and gentle camera parallax drift for spatial clarity.",
    extra: ["threejs-animation"],
  },
  {
    id: "short-form-video",
    re: /(كوميدي|كوميديا|ضحك|نكتة|موقف|ميم|comedy|funny|joke|meme|viral|reels|tiktok|shorts)/i,
    hook_target: "director",
    rule_summary: "Hook inside 2 seconds with pattern interrupts every 2.5–3.5s and snappy loop endings.",
    extra: ["beat-sync-editing"],
  },
]);

export const PLATFORM_COMPANION_RULES = Object.freeze({
  youtube: [
    { id: "youtube-agent-skill", hook_target: "platform_qa", rule_summary: "Enforce 16:9 horizontal framing, chapter-friendly pacing, retention hooks, and clear narrative structure." },
    { id: "youtube-intro-outro", hook_target: "platform_qa", rule_summary: "Reserve clean outro framing for end-screen cards inside YouTube safe margins." },
  ],
  youtube_shorts: [
    { id: "youtube-agent-skill", hook_target: "platform_qa", rule_summary: "Enforce Shorts 9:16 vertical hook inside 2 seconds and concise loopable structure." },
    { id: "short-form-video", hook_target: "director", rule_summary: "High retention pattern interrupts every 2–3s with crisp vertical focal framing." },
  ],
  instagram_reels: [
    { id: "instagram-agent-skill", hook_target: "platform_qa", rule_summary: "Optimize 9:16 Reels cover framing, caption-clear bottom margin, and shareable hook." },
    { id: "short-form-video", hook_target: "director", rule_summary: "Immediate visual hook and tight beat pacing tuned for mobile Reels scroll." },
    { id: "reel-export", hook_target: "platform_qa", rule_summary: "Keep all critical text & captions inside Reels safe zone margins." },
  ],
  instagram_feed: [
    { id: "instagram-agent-skill", hook_target: "platform_qa", rule_summary: "Frame key focal elements and bold readable Arabic text for 4:5 Instagram Feed." },
  ],
  tiktok: [
    { id: "short-form-video", hook_target: "director", rule_summary: "Aggressive 0–2s hook, rapid visual switches, and loopable closing line." },
    { id: "reel-export", hook_target: "platform_qa", rule_summary: "Clear bottom 26% and right 16% TikTok UI overlay zones." },
    { id: "caption-animation", hook_target: "caption", rule_summary: "Word-by-word active-highlight Arabic RTL captions inside TikTok safe zone." },
  ],
  facebook_reels: [
    { id: "short-form-video", hook_target: "director", rule_summary: "Fast mobile hook with clear visual story readable even without sound." },
    { id: "reel-export", hook_target: "platform_qa", rule_summary: "Respect Facebook Reels bottom 24% and right 15% safe zones." },
  ],
  facebook_feed: [
    { id: "shot-composition", hook_target: "visual", rule_summary: "Balanced 4:5 feed framing with instant high-contrast headline legibility." },
    { id: "caption-animation", hook_target: "caption", rule_summary: "Clear Arabic subtitles for muted feed autoplay." },
  ],
  linkedin: [
    { id: "shot-composition", hook_target: "visual", rule_summary: "Executive clean layout with high-trust typography and generous whitespace." },
    { id: "caption-animation", hook_target: "caption", rule_summary: "Crisp scannable captions anchored inside 4:5 safe margins." },
  ],
  x_twitter: [
    { id: "shot-composition", hook_target: "visual", rule_summary: "Punchy 16:9 headline framing built for fast timeline skimming." },
    { id: "caption-animation", hook_target: "caption", rule_summary: "Short bold RTL captions synced cleanly to narration." },
  ],
});

const EXTRA_STYLE_SKILLS = Object.freeze({
  stickman: ["stickman-video-director", "whiteboard-animation", "explainer-video", "animation-principles"],
  "stickman-2d": ["stickman-video-director", "whiteboard-animation", "explainer-video", "animation-principles"],
  documentary: ["vox-explainer", "map-animation", "shot-composition", "color-motion", "soundtrack", "caption-animation"],
  "vox-map": ["vox-explainer", "map-animation", "diagram-animation", "motion-art-direction"],
  "data-race": ["chart-animation", "animated-infographic", "data-report"],
  whiteboard: ["whiteboard-animation", "diagram-animation", "explainer-video"],
  "8bit": ["8-bit-orbit-video-template", "particle-system", "soundtrack"],
  "ascii-terminal": ["ascii-animation", "kinetic-typography"],
  "podcast-studio": ["audiogram", "caption-animation", "soundtrack"],
  "chat-story": ["text-message-animation", "short-form-video"],
  "debate-clash": ["shot-composition", "caption-animation", "soundtrack"],
  "comedy-duo": ["short-form-video", "beat-sync-editing", "soundtrack"],
  "dark-comedy": ["short-form-video", "beat-sync-editing", "color-motion"],
  "kinetic-promo": ["kinetic-typography", "beat-sync-editing", "color-motion"],
  "apple-launch": ["apple-launch-film", "kinetic-typography", "motion-art-direction"],
  "apple-keynote": ["apple-launch-film", "presentation-video", "kinetic-typography"],
  "glassmorphism-ui": ["glassmorphism", "motion-art-direction", "shot-composition"],
  "isometric-3d": ["isometric-animation", "threejs-animation", "shot-composition"],
  "parallax-depth-3d": ["threejs-animation", "color-motion", "shot-composition"],
  "swiss-editorial": ["shot-composition", "kinetic-typography", "data-report"],
  manim: ["manim", "diagram-animation", "explainer-video"],
  audiogram: ["audiogram", "caption-animation", "soundtrack"],
  shotcraft: ["video-shotcraft", "beat-sync-editing", "kinetic-typography"],
  custom: ["shot-composition", "kinetic-typography", "caption-animation"],
});

export function matchTopicSkills(promptText = "", context = {}) {
  return rankRegistrySkills(promptText, context, 6);
}

export function resolveActiveSkills({
  style = "documentary",
  prompt = "",
  custom_style = "",
  platform = "instagram_reels",
  aspect_ratio = "",
  music_mood = "",
  bpm = 0,
  sfx_intensity = "",
  rhythm = "balanced",
} = {}) {
  const platformId = normalizePlatformId(platform, aspect_ratio);
  const styleKey = String(style || "documentary").toLowerCase().trim();
  const combinedIdea = `${prompt || ""} ${custom_style || ""}`.trim();

  const out = [];
  const seen = new Set();
  const push = (id, source, hook_target, rule_summary) => {
    if (!id || seen.has(id)) return;
    if (source === "idea" && !REGISTRY_SKILL_IDS.has(id)) return;
    seen.add(id);
    const reg = REGISTRY_SKILL_MAP[id];
    out.push({ id, source, hook_target, rule_summary: reg?.summary || rule_summary });
  };

  // Layer 0: Director
  push("master-director", "director", "director", "Supervises visual modes, emotional arc, voice direction, music curves, and SFX cues across every scene.");

  // Layer 1: Style base skills
  const styleExtras = EXTRA_STYLE_SKILLS[styleKey] || EXTRA_STYLE_SKILLS[resolveStyleSkill(styleKey).id] || [];
  for (const sid of styleExtras) {
    push(sid, "style", "visual", `Core visual/motion skill bound to style '${styleKey}'.`);
  }

  // Layer 2: Dynamic Idea / Topic / Custom Style keyword matcher
  for (const item of matchTopicSkills(combinedIdea)) {
    push(item.id, "idea", item.hook_target, item.rule_summary);
  }

  // Layer 3: Dynamic Platform skills
  const platRules = PLATFORM_COMPANION_RULES[platformId] || PLATFORM_COMPANION_RULES.instagram_reels;
  for (const pr of platRules) {
    push(pr.id, "platform", pr.hook_target, pr.rule_summary);
  }

  // Layer 4: Dynamic Audio / Music / Rhythm skills
  const r = String(rhythm || "balanced").toLowerCase();
  const bpmNum = Number(bpm) || 0;
  const sfx = String(sfx_intensity || "").toLowerCase();
  const mood = String(music_mood || "").toLowerCase();
  if (r === "fast" || r === "dynamic" || bpmNum >= 115) {
    push("beat-sync-editing", "audio", "director", `Sync cuts and motion hits to ${bpmNum ? bpmNum + " BPM" : r + " pacing"}.`);
  }
  if (mood && mood !== "none") {
    push("soundtrack", "audio", "audio", `Synthesize dynamic stereo score (${mood}${bpmNum ? " @ " + bpmNum + " BPM" : ""}) with ducking & swells.`);
  } else {
    push("soundtrack", "audio", "audio", "Synthesize subtle ambient audio bed with per-scene dynamics.");
  }
  if (sfx === "high" || sfx === "rich" || sfx === "cinematic") {
    push("dramatic-sfx", "audio", "audio", `Mix ${sfx}-intensity PCM SFX cues aligned to visual & narrative transitions.`);
  }
  if (styleKey === "audiogram" || styleKey === "podcast-studio") {
    push("audiogram", "audio", "visual", "Sync live audio waveform visualization directly to voice track.");
  }
  push("voice-director", "director", "voice", "Enforce curated Arabic persona, speed curve, emotion, and gain per scene.");

  return out;
}


// =========================================================================
// v8.4 — FULL-CATALOG DYNAMIC SCORING ENGINE (145 real skills, 0 fakes)
// =========================================================================
const ARABIC_STOPWORDS = new Set([
  "في","من","على","علي","إلى","الي","عن","مع","هذا","هذه","ذلك","تلك","التي","الذي",
  "او","أو","ثم","لكن","بعد","قبل","بين","حتى","حتي","كل","بعض","غير","كان","يكون",
  "هي","هو","هم","أنا","انا","انت","أنت","نحن","ما","لا","لم","لن","قد","به","بها",
  "فيه","فيها","عليها","عليه","يا","دي","ده","اللي","بتاع","بتاعت","عشان","علشان","ازاي","إزاي"
]);
const ENGLISH_STOPWORDS = new Set([
  "the","and","for","with","that","this","from","into","your","about","how","why","what",
  "when","where","will","have","has","are","was","were","can","could","should","would","use"
]);

export function normalizeArabicText(raw = "") {
  let s = String(raw || "").toLowerCase();
  // Strip Arabic diacritics & tatweel
  s = s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, "");
  // Normalize alef, teh marbuta, alef maqsura
  s = s.replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  // Normalize punctuation to spaces
  s = s.replace(/[^\p{L}\p{N}\s_-]/gu, " ").replace(/\s+/g, " ").trim();
  return s;
}

export function tokenizeBilingual(raw = "") {
  const norm = normalizeArabicText(raw);
  if (!norm) return [];
  const rawTokens = norm.split(/\s+/).filter(Boolean);
  const out = [];
  for (const t of rawTokens) {
    if (t.length < 2) continue;
    if (ARABIC_STOPWORDS.has(t) || ENGLISH_STOPWORDS.has(t)) continue;
    out.push(t);
    // Strip common Arabic prefixes (ال, و, ب, ل, ف) for stem matching
    if (/^[\u0600-\u06FF]{4,}$/.test(t)) {
      if (t.startsWith("وال") && t.length >= 5) out.push(t.slice(3));
      else if (t.startsWith("بال") && t.length >= 5) out.push(t.slice(3));
      else if (t.startsWith("لل") && t.length >= 4) out.push(t.slice(2));
      else if (t.startsWith("ال") && t.length >= 4) out.push(t.slice(2));
      else if (/^[وبلف]/.test(t) && t.length >= 4) out.push(t.slice(1));
    }
  }
  return Array.from(new Set(out));
}

const BILINGUAL_CONCEPT_EXPANSIONS = Object.freeze([
  { re: /(ستيكمان|ستيك\s*مان|ستك\s*مان|رجل\s*عصا|شخصيه\s*خطيه|stickman|stick\s*man|stick\s*figure)/i, terms: ["whiteboard", "draw", "doodle", "sketch", "explainer", "illustration", "animation", "character", "story"] },
  { re: /(كيمياء|مخ|دماغ|عقل|اعصاب|أحياء|احياء|علم|علوم|فيزياء|طب|شرح|بيشرح|تشرح|توضيح|brain|chemistry|mind|neuro|biology|science|physics|medical|explain)/i, terms: ["explainer", "diagram", "infographic", "whiteboard", "illustration", "flowchart", "motion"] },
  { re: /(معادله|معادلات|رياضيات|جبر|تفاضل|تكامل|قانون|هندسه|equation|formula|math|calculus|algebra|theorem)/i, terms: ["manim", "math", "equation", "graph", "diagram", "explainer"] },
  { re: /(تاريخ|وثائقي|ارشيف|حرب|غزو|دوله|دول|خريطه|خرائط|جغرافيا|انتشار|قهوه|تراث|حضاره|1939|1941|1944|1945|history|documentary|archive|war|invasion|map|border|route|coffee|heritage)/i, terms: ["vox", "documentary", "map", "explainer", "archive", "film", "cinema", "grain", "timeline"] },
  { re: /(احصائيات|احصاء|مبيعات|مقارنه|ترتيب|نسبه|نمو|ارقام|بيانات|تقرير|هواتف|سنين|سنه|stats|statistics|sales|comparison|ranking|percent|growth|data|report|chart|csv)/i, terms: ["chart", "data", "report", "infographic", "race", "bar", "table", "counter", "editorial"] },
  { re: /(اعلان|إعلان|حماسي|عرض|عروض|خصم|تخفيض|محل|ورد|متجر|منتج|اطلاق|إطلاق|عد\s*تنازلي|تسويق|promo|ad|commercial|sale|discount|shop|flower|product|launch|countdown|brand|logo)/i, terms: ["promo", "launch", "ad", "countdown", "logo", "brand", "product", "demo", "kinetic", "title"] },
  { re: /(محادثه|رسائل|رساله|واتساب|شات|تيكست|chat|message|whatsapp|dm|sms|texting)/i, terms: ["text", "message", "chat", "whatsapp", "overlay", "notification"] },
  { re: /(بودكاست|مقابله|حوار|مايك|راديو|صوت|podcast|interview|mic|radio|waveform|audio)/i, terms: ["audiogram", "waveform", "podcast", "audio", "caption", "soundtrack"] },
  { re: /(بيكسل|ريترو|العاب|ألعاب|8\s*بت|اركيد|8bit|pixel|retro|game|arcade)/i, terms: ["8-bit", "pixel", "retro", "orbit", "game", "particle"] },
  { re: /(تيرمينال|كود|برمجه|هاكر|سطر\s*اوامر|تطبيق|سيرفر|ascii|terminal|cli|hacker|code|repo|developer)/i, terms: ["ascii", "terminal", "code", "repo", "glitch", "cli", "cyberpunk"] },
  { re: /(كوميدي|كوميديا|ضحك|نكته|موقف|ميم|ساخر|comedy|funny|joke|meme|satire)/i, terms: ["short-form", "hook", "retention", "beat-sync", "caption", "kinetic", "loop"] },
  { re: /(ثلاثي\s*الابعاد|ايزومتريك|عمق|مجسم|3d|isometric|depth|parallax)/i, terms: ["isometric", "3d", "threejs", "parallax", "mockup", "depth"] },
  { re: /(بلح|تمر|طعام|اكل|وصفه|قهوه|طبيعه|مطر|ليل|هادئ|شاعري|مناخ|طقس|مزاج|mood|rain|night|nature|food|dates|coffee|ambient|poetic|calm)/i, terms: ["ambient", "illustration", "color-motion", "cinematic", "light-leak", "generative", "atmospheric", "motion-art"] },
  { re: /(موشن\s*جرافيك|موشن|حركه|انتقال|انتقالات|كاميرا|اضاءه|تصوير|الوان|تايبوجرافي|خطوط|motion|animation|transition|camera|lighting|color|typography)/i, terms: ["motion", "animation", "kinetic", "typography", "color", "transition", "composition"] },
]);

export function expandBilingualConcepts(rawNorm = "") {
  const expanded = [];
  for (const c of BILINGUAL_CONCEPT_EXPANSIONS) {
    if (c.re.test(rawNorm)) expanded.push(...c.terms);
  }
  return Array.from(new Set(expanded));
}

function inferHookTarget(entry) {
  const cat = String(entry.category || "").toLowerCase();
  const id = String(entry.id || "").toLowerCase();
  if (cat === "audio" || id.includes("sound") || id.includes("audio") || id.includes("music")) return "audio";
  if (cat === "youtube-agent" || cat === "instagram-agent" || id.includes("reel") || id.includes("caption") || id.includes("safe")) return "platform_qa";
  if (cat === "strategy" || cat === "business" || cat === "pipeline") return "prompt";
  if (cat === "editing" || id.includes("beat-sync") || id.includes("pacing")) return "director";
  return "visual";
}

export function rankRegistrySkills(queryText = "", context = {}, maxResults = 6) {
  const combined = `${queryText || ""} ${context.custom_style || ""} ${context.style || ""}`.trim();
  const rawNorm = normalizeArabicText(combined);
  const tokens = tokenizeBilingual(combined);
  const concepts = expandBilingualConcepts(rawNorm);
  const plat = String(context.platform || "").toLowerCase();
  const hasAnyIdea = String(queryText || context.custom_style || "").trim().length > 0;

  const scored = [];
  for (const entry of REGISTRY_SKILLS_INDEX) {
    const idNorm = normalizeArabicText(`${entry.id} ${entry.parent || ""} ${entry.category || ""}`.replace(/[-_]/g, " "));
    const sumNorm = normalizeArabicText(entry.summary || "");
    const haystack = `${idNorm} ${sumNorm}`;

    let score = 0;
    const matchedTerms = [];

    for (const tok of tokens) {
      if (idNorm.includes(tok)) { score += 9; matchedTerms.push(tok); }
      else if (sumNorm.includes(tok)) { score += 5; matchedTerms.push(tok); }
    }
    for (const term of concepts) {
      if (entry.id.toLowerCase().includes(term)) { score += 8; matchedTerms.push(term); }
      else if (idNorm.includes(term)) { score += 6; matchedTerms.push(term); }
      else if (sumNorm.includes(term)) { score += 3.5; matchedTerms.push(term); }
    }

    // Platform affinity
    if (plat.includes("youtube") && (entry.platform === "youtube" || entry.parent === "youtube-agent-skill")) score += 4;
    if (plat.includes("instagram") && (entry.platform === "instagram" || entry.parent === "instagram-agent-skill")) score += 4;
    if ((plat.includes("tiktok") || plat.includes("reels") || plat.includes("shorts")) && entry.id.includes("short-form")) score += 4;

    // Gentle evergreen craft prior so even short/abstract words like "بلح" or "مطر بالليل" get strong, real visual/story skills
    if (["apple-launch-film", "chat-motion-overlay"].includes(entry.id) && !/(apple|mac|keynote|chat|message|whatsapp|dm|شات|رسائل|محادثه|ابل)/i.test(rawNorm)) {
      score *= 0.25;
    }
    if (hasAnyIdea && score === 0) {
      if (["motion-art-direction", "generative-illustration", "color-motion", "shot-composition", "animation-principles", "explainer-video"].includes(entry.id)) {
        score = 2.5;
      }
    }

    if (score > 0) {
      scored.push({
        id: entry.id,
        score: Number(score.toFixed(2)),
        source: "idea",
        hook_target: inferHookTarget(entry),
        category: entry.category,
        parent: entry.parent || "",
        rule_summary: entry.summary,
        matched_terms: Array.from(new Set(matchedTerms)).slice(0, 6),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  // Diversity cap: max 2 skills from the same parent super-skill so bar stays rich & balanced
  const picked = [];
  const parentCounts = {};
  for (const item of scored) {
    const pKey = item.parent || item.id;
    if ((parentCounts[pKey] || 0) >= 2) continue;
    parentCounts[pKey] = (parentCounts[pKey] || 0) + 1;
    picked.push(item);
    if (picked.length >= maxResults) break;
  }
  return picked;
}

export function getCompactRegistryCatalog() {
  return REGISTRY_SKILLS_INDEX.map((s) => `${s.id} [${s.category}]: ${s.summary}`).join("\n");
}
