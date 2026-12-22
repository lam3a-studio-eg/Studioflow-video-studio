/**
 * StudioFlow AI v5.1 — Unified Studio Catalog:
 *   - 24 distinct visual styles (ALL 15 original v4/v5 styles preserved + 9 new styles!)
 *   - 18 rich visual_type scene layouts with Arabic UI labels
 *   - 8 platform presets with automatic aspect ratios & safe-zone margins
 *   - 13 Arabic dialects × 12 voice archetypes
 *   - Multi-character Cast Config (2–4 distinct characters) + 4 quick presets
 *   - 4 Video Rhythm / Pacing presets (slow / balanced / fast / dynamic)
 *   - 6 music moods & 3 SFX intensity levels
 *   - Hybrid multi-style mixer with SHARED unified palette lock
 */

export const VISUAL_STYLES = [
  // --- Original 15 styles (preserved verbatim from v4/v5) ---
  { id: "kinetic-promo", cat: "motion", name_ar: "موشن تايبوجرافي", palette: { accent: "#B4FF39", accent2: "#38BDF8", bgA: "#13222E", bgB: "#070B10" } },
  { id: "8bit", cat: "2d", name_ar: "8-Bit طبي وعلمي", palette: { accent: "#B4FF39", accent2: "#4CC9F0", bgA: "#111A2E", bgB: "#060911" } },
  { id: "dark-comedy", cat: "2d", name_ar: "كوميديا مصرية", palette: { accent: "#FFD166", accent2: "#EF476F", bgA: "#241634", bgB: "#08060D" } },
  { id: "vox-map", cat: "doc", name_ar: "خرائط Vox", palette: { accent: "#FFD166", accent2: "#E63946", bgA: "#231E18", bgB: "#0B0A09" } },
  { id: "data-race", cat: "doc", name_ar: "سباق الأرقام", palette: { accent: "#38BDF8", accent2: "#34D399", bgA: "#0E2030", bgB: "#060C14" } },
  { id: "documentary", cat: "doc", name_ar: "ميني وثائقي 2D", palette: { accent: "#F59E0B", accent2: "#38BDF8", bgA: "#1C212A", bgB: "#080B10" } },
  { id: "chat-story", cat: "dialogue", name_ar: "قصة محادثة", multiSpeaker: true, palette: { accent: "#34D399", accent2: "#60A5FA", bgA: "#0F2224", bgB: "#060D0F" } },
  { id: "whiteboard", cat: "2d", name_ar: "رسم سبورة", palette: { accent: "#F59E0B", accent2: "#38BDF8", bgA: "#1F242B", bgB: "#0D1014" } },
  { id: "apple-launch", cat: "motion", name_ar: "إطلاق منتج", palette: { accent: "#E2E8F0", accent2: "#38BDF8", bgA: "#161B26", bgB: "#05070B" } },
  { id: "manim", cat: "doc", name_ar: "معادلات ورياضيات", palette: { accent: "#60A5FA", accent2: "#FBBF24", bgA: "#0E172A", bgB: "#050914" } },
  { id: "audiogram", cat: "doc", name_ar: "بودكاست ويف", palette: { accent: "#06D6A0", accent2: "#38BDF8", bgA: "#0E2429", bgB: "#050B0D" } },
  { id: "swiss-editorial", cat: "motion", name_ar: "تقرير سويسري", palette: { accent: "#FF4D4D", accent2: "#F8FAFC", bgA: "#1A1B20", bgB: "#0B0C0F" } },
  { id: "stickman", cat: "2d", name_ar: "ستيك مان", palette: { accent: "#34D399", accent2: "#FBBF24", bgA: "#142220", bgB: "#070D0C" } },
  { id: "shotcraft", cat: "motion", name_ar: "شوت كرافت", palette: { accent: "#F97316", accent2: "#38BDF8", bgA: "#1E1614", bgB: "#090707" } },
  { id: "custom", cat: "custom", name_ar: "ستايل مخصص", palette: { accent: "#B4FF39", accent2: "#38BDF8", bgA: "#13222E", bgB: "#070B10" } },

  // --- 9 New v5.1 Styles (3D, Glass, ASCII, Dialogue & Keynote) ---
  { id: "isometric-3d", cat: "3d", name_ar: "أيزومتريك 3D / طبقات مجسمة", palette: { accent: "#38BDF8", accent2: "#B4FF39", bgA: "#102133", bgB: "#060B14" } },
  { id: "parallax-depth-3d", cat: "3d", name_ar: "عمق 3D / بارالاكس", palette: { accent: "#22D3EE", accent2: "#F472B6", bgA: "#1B1633", bgB: "#080711" } },
  { id: "glassmorphism-ui", cat: "motion", name_ar: "واجهة زجاجية / Glassmorphism", palette: { accent: "#60A5FA", accent2: "#C084FC", bgA: "#162038", bgB: "#080C18" } },
  { id: "stickman-2d", cat: "2d", name_ar: "ستيكمان 2D / شرح مبسط", palette: { accent: "#4ADE80", accent2: "#FACC15", bgA: "#12241E", bgB: "#060C0A" } },
  { id: "ascii-terminal", cat: "doc", name_ar: "تيرمينال / ASCII ريترو", palette: { accent: "#22C55E", accent2: "#86EFAC", bgA: "#071A10", bgB: "#030906" } },
  { id: "podcast-studio", cat: "dialogue", name_ar: "بودكاست استوديو / حوار متعدد", multiSpeaker: true, palette: { accent: "#06D6A0", accent2: "#38BDF8", bgA: "#12212B", bgB: "#060A0F" } },
  { id: "debate-clash", cat: "dialogue", name_ar: "مناظرة / جدال", multiSpeaker: true, palette: { accent: "#FF4D4D", accent2: "#38BDF8", bgA: "#1D1426", bgB: "#07060C" } },
  { id: "comedy-duo", cat: "dialogue", name_ar: "ثنائي كوميدي / خناقة طريفة", multiSpeaker: true, palette: { accent: "#FFD166", accent2: "#EF476F", bgA: "#241835", bgB: "#09060E" } },
  { id: "apple-keynote", cat: "doc", name_ar: "كي نوت سينمائي / إطلاق مبسط", palette: { accent: "#F8FAFC", accent2: "#60A5FA", bgA: "#181C24", bgB: "#05070A" } },
];

export const MULTI_SPEAKER_STYLES = new Set(
  VISUAL_STYLES.filter((s) => s.multiSpeaker).map((s) => s.id)
);

export function isMultiSpeakerStyle(styleId = "") {
  return MULTI_SPEAKER_STYLES.has(String(styleId || "").toLowerCase().trim());
}

export const VISUAL_TYPES = [
  { id: "comparison_clocks", label_ar: "مقارنة بساعتين" },
  { id: "split_compare", label_ar: "مقارنة منقسمة" },
  { id: "big_stat_counter", label_ar: "رقم كبير متحرك" },
  { id: "animated_bar_chart", label_ar: "رسم بياني بالأعمدة" },
  { id: "timeline_steps", label_ar: "خط زمني" },
  { id: "iso_stack_diagram", label_ar: "رسم أيزومتريك ثلاثي" },
  { id: "quote_spotlight", label_ar: "اقتباس مميز" },
  { id: "flow_connectors", label_ar: "مخطط خطوات" },
  { id: "dialogue_bubbles", label_ar: "حوار وفقاعات" },
  { id: "wave_visualizer", label_ar: "موجة صوتية" },
  { id: "map_route", label_ar: "مسار وخريطة" },
  { id: "keynote_card", label_ar: "بطاقة عرض رئيسية" },
  { id: "whiteboard_draw", label_ar: "رسم سبورة" },
  { id: "comic_beat", label_ar: "مشهد كوميدي" },
  { id: "podcast_stage", label_ar: "استوديو بودكاست" },
  { id: "debate_split", label_ar: "مناظرة منقسمة (VS)" },
  { id: "comedy_duo_stage", label_ar: "شخصيتان كوميدي" },
  { id: "chat_thread", label_ar: "محادثة شات تفاعلية" },
];

export const VISUAL_TYPE_IDS = VISUAL_TYPES.map((v) => v.id);

export const STYLE_TO_DEFAULT_VISUAL = {
  "podcast-studio": "podcast_stage",
  "debate-clash": "debate_split",
  "comedy-duo": "comedy_duo_stage",
  "chat-story": "chat_thread",
  "isometric-3d": "iso_stack_diagram",
  "vox-map": "map_route",
  "data-race": "animated_bar_chart",
  whiteboard: "whiteboard_draw",
  audiogram: "wave_visualizer",
  "apple-keynote": "keynote_card",
};

export const PLATFORM_PRESETS = {
  "youtube-long": { label: "YouTube Long-Form", aspect_ratio: "16:9", width: 1920, height: 1080, safe_top: 64, safe_bottom: 96, safe_x: 96 },
  "youtube-shorts": { label: "YouTube Shorts", aspect_ratio: "9:16", width: 1080, height: 1920, safe_top: 140, safe_bottom: 280, safe_x: 64 },
  "instagram-reels": { label: "Instagram Reels", aspect_ratio: "9:16", width: 1080, height: 1920, safe_top: 150, safe_bottom: 290, safe_x: 64 },
  tiktok: { label: "TikTok", aspect_ratio: "9:16", width: 1080, height: 1920, safe_top: 130, safe_bottom: 300, safe_x: 72 },
  linkedin: { label: "LinkedIn Feed", aspect_ratio: "4:5", width: 1080, height: 1350, safe_top: 64, safe_bottom: 96, safe_x: 64 },
  "facebook-reels": { label: "Facebook Reels", aspect_ratio: "9:16", width: 1080, height: 1920, safe_top: 140, safe_bottom: 280, safe_x: 64 },
  "x-twitter": { label: "X / Twitter", aspect_ratio: "16:9", width: 1920, height: 1080, safe_top: 56, safe_bottom: 84, safe_x: 84 },
  "podcast-clip": { label: "Podcast Audiogram", aspect_ratio: "1:1", width: 1080, height: 1080, safe_top: 60, safe_bottom: 84, safe_x: 64 },
};

export const ARABIC_DIALECTS = [
  "eg", "ms", "sa", "ae", "kw", "qa", "bh", "om", "sh", "lb", "jo", "ps", "ma",
];

export const VOICE_ARCHETYPES = [
  "teach", "story", "doc", "comedy", "ads", "news",
  "sport", "trend", "calm", "energetic", "dramatic", "conversational",
];

export const MUSIC_MOODS = [
  "documentary_drone", "lofi_warm", "tech_pulse", "upbeat_funk", "dramatic_tension", "none",
];

export const SFX_LEVELS = ["off", "subtle", "rich"];

export const RHYTHM_PRESETS = {
  slow: { id: "slow", label_ar: "بطيء / تأملي", min_sec: 6, max_sec: 10, target_sec: 8, anim_speed: 0.72, enter_sec: 0.7, voice_rate: 0.92, pause_sec: 0.34 },
  balanced: { id: "balanced", label_ar: "منضبط / متوازن", min_sec: 4, max_sec: 6, target_sec: 5, anim_speed: 1.0, enter_sec: 0.45, voice_rate: 1.0, pause_sec: 0.25 },
  fast: { id: "fast", label_ar: "سريع / تفاعلي", min_sec: 2, max_sec: 3.5, target_sec: 2.8, anim_speed: 1.45, enter_sec: 0.25, voice_rate: 1.12, pause_sec: 0.16 },
  dynamic: { id: "dynamic", label_ar: "ديناميكي (هوك سريع ← متن متوازن ← ختام حاد)", min_sec: 2, max_sec: 6, target_sec: 4.5, anim_speed: 1.15, enter_sec: 0.35, voice_rate: 1.04, pause_sec: 0.22 },
};

export const CAST_PRESETS = {
  host_guest: {
    id: "host_guest",
    label_ar: "مذيع + ضيف",
    cast: [
      { id: "host", name_ar: "المذيع", role: "host", dialect: "eg", voice_archetype: "teach", tone: "curious", avatar_color: "#06D6A0", side: "right" },
      { id: "guest", name_ar: "الضيف الخبير", role: "guest", dialect: "eg", voice_archetype: "story", tone: "confident", avatar_color: "#38BDF8", side: "left" },
    ],
  },
  debate_two: {
    id: "debate_two",
    label_ar: "مناظرة شخصيتين",
    cast: [
      { id: "side_a", name_ar: "الطرف الأول", role: "pro", dialect: "eg", voice_archetype: "news", tone: "assertive", avatar_color: "#FF4D4D", side: "right" },
      { id: "side_b", name_ar: "الطرف الثاني", role: "con", dialect: "eg", voice_archetype: "doc", tone: "skeptical", avatar_color: "#38BDF8", side: "left" },
    ],
  },
  comedy_friends: {
    id: "comedy_friends",
    label_ar: "اتنين صحاب بيتناقشوا/بيتخانقوا",
    cast: [
      { id: "friend_a", name_ar: "أحمد", role: "host", dialect: "eg", voice_archetype: "comedy", tone: "excited", avatar_color: "#FFD166", side: "right" },
      { id: "friend_b", name_ar: "كريم", role: "guest", dialect: "eg", voice_archetype: "story", tone: "sarcastic", avatar_color: "#EF476F", side: "left" },
    ],
  },
  panel_three: {
    id: "panel_three",
    label_ar: "لجنة 3 أشخاص",
    cast: [
      { id: "host", name_ar: "المدير", role: "host", dialect: "eg", voice_archetype: "teach", tone: "calm", avatar_color: "#06D6A0", side: "right" },
      { id: "expert_a", name_ar: "سارة", role: "guest", dialect: "eg", voice_archetype: "doc", tone: "analytical", avatar_color: "#38BDF8", side: "center" },
      { id: "expert_b", name_ar: "طارق", role: "guest", dialect: "eg", voice_archetype: "comedy", tone: "playful", avatar_color: "#FFD166", side: "left" },
    ],
  },
};

const DEFAULT_AVATAR_COLORS = ["#06D6A0", "#38BDF8", "#FFD166", "#EF476F"];
const DEFAULT_SIDES = ["right", "left", "center", "left"];

export function normalizeCast(castInput, opts = {}) {
  const presetKey = String(opts.castPreset || "").trim();
  const preset = CAST_PRESETS[presetKey];
  const rawList = Array.isArray(castInput) && castInput.length > 0
    ? castInput
    : (preset ? preset.cast : CAST_PRESETS.host_guest.cast);

  const usedIds = new Set();
  const normalized = [];

  for (let i = 0; i < rawList.length && normalized.length < 4; i++) {
    const c = rawList[i] || {};
    let id = String(c.id || c.role || `char_${i + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "") || `char_${i + 1}`;
    if (usedIds.has(id)) id = `${id}_${i + 1}`;
    usedIds.add(id);

    const dialect = ARABIC_DIALECTS.includes(String(c.dialect || "").toLowerCase())
      ? String(c.dialect).toLowerCase()
      : (ARABIC_DIALECTS.includes(opts.defaultDialect) ? opts.defaultDialect : "eg");
    const archetype = VOICE_ARCHETYPES.includes(String(c.voice_archetype || c.archetype || "").toLowerCase())
      ? String(c.voice_archetype || c.archetype).toLowerCase()
      : (i === 0 ? (opts.hostArchetype || "teach") : (opts.guestArchetype || "story"));
    const side = ["left", "right", "center"].includes(String(c.side || "").toLowerCase())
      ? String(c.side).toLowerCase()
      : DEFAULT_SIDES[i % DEFAULT_SIDES.length];

    normalized.push({
      id,
      name_ar: String(c.name_ar || c.name || `شخصية ${i + 1}`).trim().slice(0, 32),
      role: String(c.role || (i === 0 ? "host" : "guest")).trim(),
      dialect,
      voice_archetype: archetype,
      tone: String(c.tone || c.emotion || "neutral").trim(),
      avatar_color: /^#[0-9a-fA-F]{6}$/.test(String(c.avatar_color || ""))
        ? String(c.avatar_color)
        : DEFAULT_AVATAR_COLORS[i % DEFAULT_AVATAR_COLORS.length],
      side,
    });
  }

  if (opts.requireMulti && normalized.length < 2) {
    const fallback = CAST_PRESETS.host_guest.cast;
    for (const f of fallback) {
      if (normalized.length >= 2) break;
      let fid = f.id;
      if (usedIds.has(fid)) fid = `${fid}_2`;
      usedIds.add(fid);
      normalized.push({ ...f, id: fid });
    }
  }

  return normalized;
}

export function getRhythmSpec(rhythm = "balanced") {
  return RHYTHM_PRESETS[String(rhythm || "balanced").toLowerCase()] || RHYTHM_PRESETS.balanced;
}

export function getPlatformSpec(platformId = "instagram-reels") {
  const key = String(platformId || "").toLowerCase();
  return PLATFORM_PRESETS[key] || PLATFORM_PRESETS["instagram-reels"];
}

export function getStylePalette(styleId = "kinetic-promo") {
  const found = VISUAL_STYLES.find((s) => s.id === styleId);
  return found ? found.palette : VISUAL_STYLES[0].palette;
}

export function applyRhythmTiming(scenes = [], rhythm = "balanced") {
  const spec = getRhythmSpec(rhythm);
  let cursor = 0;
  return scenes.map((s, idx) => {
    const rawDur = Number(s?.end_sec) - Number(s?.start_sec);
    let dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : spec.target_sec;
    if (spec.id === "dynamic") {
      if (idx === 0) dur = Math.max(2, Math.min(3, dur));
      else if (idx === scenes.length - 1) dur = Math.max(2.5, Math.min(4, dur));
      else dur = Math.max(4, Math.min(6, dur));
    } else {
      dur = Math.max(spec.min_sec, Math.min(spec.max_sec, dur));
    }
    const start_sec = Number(cursor.toFixed(2));
    const end_sec = Number((cursor + dur).toFixed(2));
    cursor = end_sec;
    return { ...s, start_sec, end_sec };
  });
}

export function assignHybridStyles(scenes = [], opts = {}) {
  const primary = VISUAL_STYLES.some((s) => s.id === opts.primaryStyle) ? opts.primaryStyle : "kinetic-promo";
  const secondaries = Array.isArray(opts.secondaryStyles)
    ? opts.secondaryStyles.filter((s) => VISUAL_STYLES.some((x) => x.id === s) && s !== primary).slice(0, 2)
    : [];
  const autoMix = Boolean(opts.autoMix);
  const sharedPalette = getStylePalette(primary);

  const pool = autoMix
    ? [primary, ...(secondaries.length ? secondaries : (isMultiSpeakerStyle(primary) ? ["kinetic-promo", "data-race"] : ["isometric-3d", "data-race"]))].slice(0, 3)
    : [primary, ...secondaries].slice(0, 3);

  let prevVisual = null;
  const styledScenes = scenes.map((s, idx) => {
    const chosenStyle = pool[idx % pool.length];
    let vt = String(s?.visual_type || "").toLowerCase().trim();
    const defaultForStyle = STYLE_TO_DEFAULT_VISUAL[chosenStyle];
    if (defaultForStyle && (!VISUAL_TYPE_IDS.includes(vt) || (secondaries.length === 0 && !autoMix && isMultiSpeakerStyle(chosenStyle)))) {
      vt = defaultForStyle;
    } else if (!VISUAL_TYPE_IDS.includes(vt) || vt === prevVisual) {
      vt = defaultForStyle || "keynote_card";
      if (!defaultForStyle && vt === prevVisual) {
        vt = defaultForStyle || "timeline_steps";
      }
    }
    prevVisual = vt;
    return {
      ...s,
      style_override: chosenStyle,
      visual_type: vt,
      palette_lock: sharedPalette,
    };
  });

  return {
    primary_style: primary,
    active_styles: pool,
    palette_lock: sharedPalette,
    scenes: styledScenes,
  };
}

export function resolveSpeakerCharacter({
  dialect = "eg",
  speaker = "host",
  hostArchetype = "teach",
  guestArchetype = "story",
  multiSpeaker = false,
  cast = [],
}) {
  if (Array.isArray(cast) && cast.length > 0) {
    const sp = String(speaker || "").toLowerCase().trim();
    const match = cast.find((c) => c.id?.toLowerCase() === sp) ||
      cast.find((c) => c.role?.toLowerCase() === sp) ||
      cast[0];
    if (match) {
      const md = ARABIC_DIALECTS.includes(match.dialect) ? match.dialect : (ARABIC_DIALECTS.includes(dialect) ? dialect : "eg");
      const ma = VOICE_ARCHETYPES.includes(match.voice_archetype) ? match.voice_archetype : "teach";
      return `${md}_${ma}`;
    }
  }

  const d = ARABIC_DIALECTS.includes(dialect) ? dialect : "eg";
  const sp = String(speaker || "host").toLowerCase();
  if (multiSpeaker && (sp === "guest" || sp === "quote" || sp === "expert" || sp === "narrator2" || sp === "side_b" || sp === "friend_b")) {
    const g = VOICE_ARCHETYPES.includes(guestArchetype) && guestArchetype !== hostArchetype ? guestArchetype : "story";
    return `${d}_${g}`;
  }
  const h = VOICE_ARCHETYPES.includes(hostArchetype) ? hostArchetype : "teach";
  return `${d}_${h}`;
}

export const STYLE_AUTO_PRESETS = {
  "kinetic-promo": {
    "dialect": "eg",
    "archetype": "trend",
    "mood": "upbeat_funk",
    "bpm": 120,
    "sfx_intensity": "high",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "auto",
    "cast_preset": null
  },
  "8bit": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "chiptune_8bit",
    "bpm": 126,
    "sfx_intensity": "high",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "dark-comedy": {
    "dialect": "eg",
    "archetype": "comedy",
    "mood": "upbeat_funk",
    "bpm": 112,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "vox-map": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "documentary_drone",
    "bpm": 92,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "data-race": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "tech_pulse",
    "bpm": 110,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "documentary": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "documentary_drone",
    "bpm": 84,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "chat-story": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 96,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "comedy_friends"
  },
  "whiteboard": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 96,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "apple-launch": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 108,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "manim": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "ambient_minimal",
    "bpm": 88,
    "sfx_intensity": "low",
    "rhythm": "slow",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "audiogram": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 90,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "swiss-editorial": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "ambient_minimal",
    "bpm": 92,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "stickman": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 104,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "shotcraft": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 114,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "custom": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "tech_pulse",
    "bpm": 100,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "isometric-3d": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "tech_pulse",
    "bpm": 106,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "parallax-depth-3d": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "dramatic_tension",
    "bpm": 94,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "glassmorphism-ui": {
    "dialect": "eg",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 112,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "auto",
    "cast_preset": null
  },
  "stickman-2d": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 102,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "ascii-terminal": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "chiptune_8bit",
    "bpm": 118,
    "sfx_intensity": "medium",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "podcast-studio": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 92,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "host_guest"
  },
  "debate-clash": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "dramatic_tension",
    "bpm": 116,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "debate_two"
  },
  "comedy-duo": {
    "dialect": "eg",
    "archetype": "comedy",
    "mood": "upbeat_funk",
    "bpm": 116,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "comedy_friends"
  },
  "apple-keynote": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "ambient_minimal",
    "bpm": 98,
    "sfx_intensity": "low",
    "rhythm": "slow",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  }
};
export function getStyleAutoPreset(id) { return STYLE_AUTO_PRESETS[String(id || "")] || STYLE_AUTO_PRESETS["kinetic-promo"]; }
