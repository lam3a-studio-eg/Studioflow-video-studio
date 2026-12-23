/**
 * StudioFlow AI v7.0 — Master Director ("master-director" / المخرج).
 * Deterministic film-director brain that supervises the entire active skill stack
 * (platform + style + visual + motion + audio/SFX + caption + voice direction)
 * and writes a concrete `director_plan` onto `scene.json` plus `s.director` per scene.
 *
 * Pure ESM (zero Node-only imports) — runs identically in Cloudflare Worker and Node Renderer.
 */
import { resolveExecutableStack, normalizePlatformId } from "./skill-runtime.js";

/**
 * Curated Arabic Voice Personas Registry (v7.1).
 * Matches Arabic Voice Studio API (`dialect` + `character` = `<dialect>_<archetype>`).
 * HARD-BANS raw upstream voice names (Charon, Puck, Orus, Sulafat, etc.).
 */
export const SUPPORTED_DIALECTS = Object.freeze([
  "eg", "sa", "ae", "kw", "qa", "bh", "om", "sh", "lb", "jo", "ps", "ma", "ms",
]);

export const SUPPORTED_ARCHETYPES = Object.freeze([
  "doc", "news", "sport", "story", "teach", "comedy", "ads", "trend",
]);

export const BANNED_RAW_VOICE_NAMES = Object.freeze(new Set([
  "charon", "puck", "orus", "sulafat", "aoede", "fenrir", "kore", "leda", "zephyr",
  "achernar", "achird", "algenib", "algieba", "alnilam", "autonoe", "callirrhoe",
  "despina", "enceladus", "erinome", "gacrux", "iapetus", "laomedeia", "pulcherrima",
  "rasalgethi", "sadachbia", "sadaltager", "schedar", "umbriel", "vindemiatrix", "zubenelgenubi",
]));

export const ARABIC_VOICE_PERSONAS = Object.freeze({
  ms_doc:    { id: "ms_doc",    dialect: "ms", archetype: "doc",    label_ar: "صوت وثائقي فصحى وقور",     fallbacks: ["ms_story", "ms_news"] },
  ms_news:   { id: "ms_news",   dialect: "ms", archetype: "news",   label_ar: "مذيع أخبار فصحى رسمي",     fallbacks: ["ms_doc", "ms_story"] },
  ms_story:  { id: "ms_story",  dialect: "ms", archetype: "story",  label_ar: "راوي قصص فصحى دافئ",       fallbacks: ["ms_doc", "ms_teach"] },
  ms_teach:  { id: "ms_teach",  dialect: "ms", archetype: "teach",  label_ar: "شارح تعليمي فصحى واضح",    fallbacks: ["ms_story", "ms_doc"] },
  ms_sport:  { id: "ms_sport",  dialect: "ms", archetype: "sport",  label_ar: "معلق رياضي فصحى حماسي",    fallbacks: ["ms_news", "ms_ads"] },
  ms_ads:    { id: "ms_ads",    dialect: "ms", archetype: "ads",    label_ar: "صوت إعلاني فصحى مقنع",     fallbacks: ["ms_news", "ms_story"] },
  ms_comedy: { id: "ms_comedy", dialect: "ms", archetype: "comedy", label_ar: "صوت ساخر فصحى خفيف",       fallbacks: ["ms_story", "eg_comedy"] },
  ms_trend:  { id: "ms_trend",  dialect: "ms", archetype: "trend",  label_ar: "صوت تريند فصحى سريع",      fallbacks: ["ms_ads", "ms_story"] },
  eg_story:  { id: "eg_story",  dialect: "eg", archetype: "story",  label_ar: "حكواتي مصري دافئ",         fallbacks: ["eg_teach", "eg_doc"] },
  eg_comedy: { id: "eg_comedy", dialect: "eg", archetype: "comedy", label_ar: "كوميدي مصري حيوي",         fallbacks: ["eg_story", "eg_trend"] },
  eg_teach:  { id: "eg_teach",  dialect: "eg", archetype: "teach",  label_ar: "شارح مصري واضح",           fallbacks: ["eg_story", "eg_news"] },
  eg_doc:    { id: "eg_doc",    dialect: "eg", archetype: "doc",    label_ar: "راوي وثائقي مصري",         fallbacks: ["ms_doc", "eg_story"] },
  eg_news:   { id: "eg_news",   dialect: "eg", archetype: "news",   label_ar: "مذيع مصري رسمي",           fallbacks: ["ms_news", "eg_teach"] },
  eg_ads:    { id: "eg_ads",    dialect: "eg", archetype: "ads",    label_ar: "صوت إعلاني مصري",          fallbacks: ["eg_trend", "eg_story"] },
  eg_trend:  { id: "eg_trend",  dialect: "eg", archetype: "trend",  label_ar: "صوت ريلز مصري عصري",       fallbacks: ["eg_ads", "eg_comedy"] },
  sa_story:  { id: "sa_story",  dialect: "sa", archetype: "story",  label_ar: "راوي سعودي دافئ",          fallbacks: ["sa_doc", "ms_story"] },
  sa_doc:    { id: "sa_doc",    dialect: "sa", archetype: "doc",    label_ar: "راوي وثائقي سعودي",        fallbacks: ["ms_doc", "sa_story"] },
  lb_story:  { id: "lb_story",  dialect: "lb", archetype: "story",  label_ar: "راوي لبناني دافئ",         fallbacks: ["ms_story", "eg_story"] },
  sh_story:  { id: "sh_story",  dialect: "sh", archetype: "story",  label_ar: "راوي شامي دافئ",           fallbacks: ["ms_story", "eg_story"] },
});

export function normalizeDialectCode(raw = "eg") {
  const d = String(raw || "eg").toLowerCase().trim();
  if (d === "msa" || d === "fusha" || d === "ar_msa" || d === "ar-msa") return "ms";
  return SUPPORTED_DIALECTS.includes(d) ? d : "eg";
}

export function sanitizeArchetype(raw = "teach") {
  const a = String(raw || "teach").toLowerCase().trim();
  if (a === "host" || a === "presenter") return "teach";
  if (a === "promo") return "ads";
  if (SUPPORTED_ARCHETYPES.includes(a)) return a;
  return "teach";
}

export function resolveCuratedVoicePersona(dialect = "eg", archetype = "teach") {
  const d = normalizeDialectCode(dialect);
  const rawA = String(archetype || "teach").toLowerCase().trim();
  const safeA = BANNED_RAW_VOICE_NAMES.has(rawA) ? "story" : sanitizeArchetype(rawA);
  const key = `${d}_${safeA}`;
  if (ARABIC_VOICE_PERSONAS[key]) return ARABIC_VOICE_PERSONAS[key];
  const fallbackList = Array.from(new Set([
    ARABIC_VOICE_PERSONAS[`${d}_story`]?.id || `${d}_story`,
    ARABIC_VOICE_PERSONAS[`ms_${safeA}`]?.id || `ms_${safeA}`,
    "ms_story",
  ].filter((x) => x !== key)));
  return {
    id: key,
    dialect: d,
    archetype: safeA,
    label_ar: `صوت ${d} (${safeA})`,
    fallbacks: fallbackList,
  };
}

export function getFallbackCharacters(primaryChar = "ms_doc", dialect = "ms") {
  const d = normalizeDialectCode(dialect);
  const entry = ARABIC_VOICE_PERSONAS[primaryChar];
  if (entry?.fallbacks?.length) return [...entry.fallbacks];
  return Array.from(new Set([`${d}_story`, `${d}_news`, "ms_story", "ms_doc"].filter((c) => c !== primaryChar)));
}


const MAP_RE = /(خريطة|حدود|تقدم|غزو|اجتياح|بولندا|أوروبا|باريس|برلين|لندن|موسكو|مصر|القاهرة|نهر|جبهة|شرق|غرب|شمال|جنوب|سيطر|map|border|invasion|advance|front|route|europe|poland|berlin|paris|london|moscow|cairo|egypt|war\s*map)/i;
const WAR_RE = /(حرب|معركة|قصف|انفجار|هجوم|جيش|جنود|دبابة|غارة|رصاص|دمار|سلاح|مدفعية|غزو|استسلام|سقوط|تحرير|نصر|war|battle|bomb|explos|attack|army|troop|tank|artillery|blitz|invad|fall\s+of|liberation|wwii|ww2|1939|1940|1941|1942|1943|1944|1945)/i;
const TRAGEDY_RE = /(موت|ضحايا|كارثة|انهيار|أزمة|خسارة|دمار|مأساة|صمت|وداع|حزن|سقوط|نهاية|ملايين|death|victim|tragedy|ruin|collapse|fall|loss|silence|aftermath|killed|dead|million)/i;
const SHOCK_RE = /(فجأة|صدمة|المفاجأة|لكن|الحقيقة|السر|تخيل|انهار|انقلب|غيرت|سرعان|unexpected|shock|sudden|secret|truth|plot|twist|however|changed\s+everything|never)/i;
const DOC_RE = /(معاهدة|وثيقة|ملف|اتفاق|تقرير|سجل|دستور|قرار|أرشيف|قانون|نظام\s+دولي|مؤتمر|treaty|document|dossier|file|record|archive|agreement|charter|report|law|united\s+nations)/i;
const DATA_RE = /(%|نسبة|مليون|مليار|إحصائ|رقم|أرقام|بيانات|مقارنة|ارتفاع|انخفاض|ترتيب|نمو|stat|percent|million|billion|data|chart|rank|growth|metric|\b\d{2,}\b)/i;
const TECH_RE = /(كود|برمجة|ذكاء|نظام|خوارزمية|تطبيق|سيرفر|أتمتة|تكنولوجيا|code|ai|algorithm|server|tech|hack|terminal|software|api|automation)/i;
const YEAR_RE = /\b(1[5-9]\d{2}|20[0-3]\d)\b/;


const MODERN_BRIDGE_RE = /(اليوم|الآن|حالياً|حاليا|في عصرنا|العالم الحديث|لا تزال|حتى اليوم|أوروبا الحديثة|في وقتنا|today|nowadays|modern|currently|present\s+day|still\s+shapes?|remains?\s+today|legacy\s+today)/i;

function classifySceneEra(text, topicTitle, globalIsHistorical, globalAnchor) {
  // Closing/bridging scenes connecting past to present intelligently shift to "modern"!
  if (MODERN_BRIDGE_RE.test(text) && !/\b(19[0-4]\d|18\d\d)\b/.test(text)) {
    return { era_mode: "modern", era_range: "2010-2026", era_query_anchor: "" };
  }
  const sceneYears = (String(text || "").match(/\b(1[89]\d{2}|20[0-2]\d)\b/g) || []).map(Number);
  if (sceneYears.length > 0) {
    const minY = Math.min(...sceneYears);
    const maxY = Math.max(...sceneYears);
    if (maxY < 1995) {
      return {
        era_mode: "historical",
        era_range: minY === maxY ? `${minY}` : `${minY}-${maxY}`,
        era_query_anchor: globalAnchor ? `${globalAnchor} ${minY}` : `${minY}`,
      };
    }
    return { era_mode: "modern", era_range: `${minY}-${maxY}`, era_query_anchor: "" };
  }
  if (globalIsHistorical) {
    return { era_mode: "historical", era_range: "historical", era_query_anchor: globalAnchor || "" };
  }
  return { era_mode: "timeless", era_range: "", era_query_anchor: "" };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function classifyNarrativeBeat(idx, total, text, styleId) {
  if (idx === 0) return { beat: "hook", intensity: 0.78 };
  if (idx === total - 1) {
    if (styleId === "documentary" || styleId === "vox-map") return { beat: "reflection", intensity: 0.42 };
    if (styleId === "kinetic-promo" || styleId === "apple-launch" || styleId === "shotcraft") return { beat: "cta", intensity: 0.74 };
    return { beat: "aftermath", intensity: 0.48 };
  }
  const progress = idx / Math.max(1, total - 1);
  if (progress >= 0.45 && progress <= 0.82 && (WAR_RE.test(text) || SHOCK_RE.test(text))) return { beat: "climax", intensity: 0.96 };
  if (TRAGEDY_RE.test(text) && progress >= 0.55) return { beat: "aftermath", intensity: 0.34 };
  if (SHOCK_RE.test(text)) return { beat: "shock_reveal", intensity: 0.88 };
  if (progress < 0.38) return { beat: "context", intensity: 0.55 };
  return { beat: "escalation", intensity: clamp(0.62 + progress * 0.28, 0.62, 0.9) };
}

function chooseVisualMode(s, idx, total, styleSkill, text, hasRealMedia, mediaType) {
  const allowed = styleSkill.allowed_visual_modes || ["keynote_hero", "kinetic_quote"];
  const engine = styleSkill.visual_engine;

  // Multi-speaker modes strictly locked to non-solo styles
  if (!styleSkill.solo_only) {
    if (engine === "debate-split" && allowed.includes("split_debate")) return "split_debate";
    if (engine === "podcast-studio" && allowed.includes("podcast_stage")) return "podcast_stage";
    if (engine === "dark-comedy" && allowed.includes("comedy_duo")) return "comedy_duo";
    if (engine === "chat-story" && allowed.includes("chat_thread")) return "chat_thread";
  }

  // Real verified archival media wins when available & allowed
  if (hasRealMedia && (allowed.includes("archival_photo") || allowed.includes("archival_video"))) {
    if (mediaType === "video" && allowed.includes("archival_video")) return "archival_video";
    return "archival_photo";
  }

  // Explicit scene preference if valid for style
  const reqMode = String(s.director?.visual_mode || s.visual_mode || "").toLowerCase();
  if (reqMode && allowed.includes(reqMode)) return reqMode;

  // Style-specific engines
  if (engine === "8bit") return "pixel_8bit";
  if (engine === "ascii-terminal") return "ascii_terminal";
  if (engine === "whiteboard") return allowed.includes("whiteboard_draw") ? "whiteboard_draw" : "kinetic_quote";
  if (engine === "data-race") return DATA_RE.test(text) || idx === 0 ? "data_chart" : "kinetic_quote";
  if (engine === "swiss-editorial") {
    if (DOC_RE.test(text)) return "dossier_clipping";
    if (DATA_RE.test(text)) return "data_chart";
    return "kinetic_quote";
  }
  if (engine === "kinetic-promo" || engine === "apple-launch") {
    if (idx === 0 || idx === total - 1) return "keynote_hero";
    if (DATA_RE.test(text) && allowed.includes("data_chart")) return "data_chart";
    return "kinetic_quote";
  }

  // Documentary & Vox-map intelligent hybrid multi-style alternation
  const hybridAllowed = Array.isArray(s._hybrid_modes) && s._hybrid_modes.length > 0 ? s._hybrid_modes : null;
  const canUse = (m) => allowed.includes(m) && (!hybridAllowed || hybridAllowed.includes(m));
  if (MAP_RE.test(text) && canUse("vox_map")) return "vox_map";
  if (/(توضيح|شرح|كيف|سبب|مخطط|علاقة|خطة|مقارنة|رابط|بينما|explain|why|how|link|plan)/i.test(text) && canUse("whiteboard_draw")) return "whiteboard_draw";
  if (DOC_RE.test(text) && allowed.includes("dossier_clipping")) return "dossier_clipping";
  if (YEAR_RE.test(text) && idx > 0 && idx < total - 1 && allowed.includes("timeline_ribbon")) return "timeline_ribbon";
  if (SHOCK_RE.test(text) && allowed.includes("kinetic_quote")) return "kinetic_quote";
  if (idx === total - 1 && allowed.includes("dossier_clipping")) return "dossier_clipping";
  if (idx % 3 === 0 && allowed.includes("vox_map")) return "vox_map";
  if (idx % 3 === 1 && allowed.includes("timeline_ribbon")) return "timeline_ribbon";
  return allowed[0] || "kinetic_quote";
}

function chooseVoiceDirection({ beat, intensity, text, styleSkill, platformSkill, idx, total, identityDna = null }) {
  const isDoc = styleSkill.id === "documentary" || styleSkill.id === "vox-map" || styleSkill.id === "parallax-depth-3d";
  const isComedy = styleSkill.id === "dark-comedy";
  const isPromo = styleSkill.id === "kinetic-promo" || styleSkill.id === "apple-launch" || styleSkill.id === "shotcraft";
  const bias = Number(platformSkill.voice_rules?.speed_bias || 0);
  const pauseScale = Number(platformSkill.voice_rules?.pause_scale || 1.0);

  let emotion = "neutral";
  let speed = 1.0;
  let energy = 0.6;
  let volume_db = 0;
  let pause_before_ms = idx === 0 ? 0 : Math.round(140 * pauseScale);
  let pause_after_ms = Math.round(220 * pauseScale);

  if (beat === "hook") {
    emotion = isComedy ? "excited" : isDoc ? "dramatic" : "urgent";
    speed = (isDoc ? 0.96 : 1.05) + bias;
    energy = isDoc ? 0.82 : 0.88;
    volume_db = 0.8;
    pause_after_ms = Math.round(260 * pauseScale);
  } else if (beat === "climax") {
    emotion = WAR_RE.test(text) ? "urgent" : "dramatic";
    speed = (WAR_RE.test(text) ? 1.06 : 1.02) + bias;
    energy = 0.96;
    volume_db = 1.6;
    pause_before_ms = Math.round(220 * pauseScale);
    pause_after_ms = Math.round(340 * pauseScale);
  } else if (beat === "shock_reveal") {
    emotion = isComedy ? "sarcastic" : "tense";
    speed = 0.94 + bias;
    energy = 0.86;
    volume_db = 1.0;
    pause_before_ms = Math.round(280 * pauseScale);
    pause_after_ms = Math.round(300 * pauseScale);
  } else if (beat === "aftermath" || beat === "reflection") {
    emotion = TRAGEDY_RE.test(text) ? "sad" : isDoc ? "solemn" : "reflective";
    speed = (isDoc ? 0.89 : 0.93) + bias;
    energy = 0.4;
    volume_db = -1.2;
    pause_before_ms = Math.round(300 * pauseScale);
    pause_after_ms = idx === total - 1 ? 420 : Math.round(320 * pauseScale);
  } else if (beat === "escalation") {
    emotion = isDoc ? "tense" : isPromo ? "excited" : "dramatic";
    speed = 1.01 + bias;
    energy = clamp(0.72 + intensity * 0.16, 0.72, 0.9);
    volume_db = 0.4;
  } else if (beat === "cta") {
    emotion = "excited";
    speed = 1.05 + bias;
    energy = 0.85;
    volume_db = 0.8;
  } else {
    emotion = isDoc ? "solemn" : isComedy ? "sarcastic" : "neutral";
    speed = (isDoc ? 0.94 : 1.0) + bias;
    energy = isDoc ? 0.58 : 0.62;
    volume_db = 0.0;
  }

  const idVoiceBase = identityDna?.voice_baseline || identityDna?.director_dna?.voice_direction_baseline || null;
  let idDialect = identityDna?.dialect || styleSkill.voice_defaults?.dialect || "ms";
  let idArch = identityDna?.archetype || styleSkill.voice_defaults?.archetype || "doc";
  if (identityDna?.voice_persona && String(identityDna.voice_persona).includes("_")) {
    const parts = String(identityDna.voice_persona).toLowerCase().trim().split("_");
    idDialect = normalizeDialectCode(parts[0] || idDialect);
    idArch = sanitizeArchetype(parts.slice(1).join("_") || idArch);
  }
  const persona = resolveCuratedVoicePersona(idDialect, idArch);
  if (idVoiceBase) {
    if (Number.isFinite(Number(idVoiceBase.speed || idVoiceBase.avg_speed))) {
      const baseSpd = Number(idVoiceBase.speed || idVoiceBase.avg_speed);
      speed = clamp((speed + baseSpd) / 2, 0.85, 1.18);
      if (idVoiceBase.lock_speed) speed = baseSpd;
    }
    if (Number.isFinite(Number(idVoiceBase.target_gain_db))) {
      volume_db = Number(idVoiceBase.target_gain_db);
    }
    if (idVoiceBase.emotion_curve && typeof idVoiceBase.emotion_curve === "object" && idVoiceBase.emotion_curve[beat]) {
      emotion = String(idVoiceBase.emotion_curve[beat]);
    } else if (idVoiceBase.emotion && idVoiceBase.lock_emotion) {
      emotion = String(idVoiceBase.emotion);
    }
  }
  return {
    persona: persona.id,
    persona_label_ar: persona.label_ar,
    dialect: persona.dialect,
    fallback_characters: getFallbackCharacters(persona.id, persona.dialect),
    emotion,
    speed: Number(clamp(speed, 0.85, 1.18).toFixed(2)),
    energy: Number(clamp(energy, 0.15, 1.0).toFixed(2)),
    expr: Number(clamp(energy, 0.15, 1.0).toFixed(2)),
    volume_db: Number(clamp(volume_db, -3.0, 2.5).toFixed(1)),
    pause_before_ms,
    pause_after_ms,
  };
}

function chooseMusicCue({ beat, intensity, platformSkill, idx, total, identityDna = null }) {
  const idScale = Number(identityDna?.director_dna?.music_cue_profile?.swell_gain_scale || identityDna?.music_gain_scale || 1.0);
  const scale = Number(platformSkill.audio_rules?.music_gain_scale || 1.0) * (Number.isFinite(idScale) ? idScale : 1.0);
  if (beat === "climax") return { curve: "climax_peak", music_gain: Number(clamp(0.46 * scale, 0.2, 0.62).toFixed(2)), duck_under_voice: true };
  if (beat === "aftermath" || beat === "reflection") {
    return {
      curve: idx === total - 1 ? "fade_out" : "drop_silence",
      music_gain: Number(clamp((idx === total - 1 ? 0.18 : 0.08) * scale, 0.04, 0.28).toFixed(2)),
      duck_under_voice: true,
    };
  }
  if (beat === "shock_reveal") return { curve: "drop_silence", music_gain: Number(clamp(0.12 * scale, 0.05, 0.25).toFixed(2)), duck_under_voice: true };
  if (beat === "escalation") return { curve: "tension_build", music_gain: Number(clamp((0.28 + intensity * 0.14) * scale, 0.18, 0.5).toFixed(2)), duck_under_voice: true };
  if (beat === "hook") return { curve: "swell", music_gain: Number(clamp(0.32 * scale, 0.18, 0.48).toFixed(2)), duck_under_voice: true };
  return { curve: "soft_bed", music_gain: Number(clamp(0.22 * scale, 0.12, 0.36).toFixed(2)), duck_under_voice: true };
}

function chooseSfxCues({ beat, visualMode, text, idx, durSec, styleId }) {
  const cues = [];
  const d = Math.max(1.5, Number(durSec) || 4);
  const safeOffset = (t) => Number(clamp(t, 0, Math.max(0, d - 0.15)).toFixed(2));

  if (idx > 0) {
    if (beat === "climax") cues.push({ type: "riser", at_offset_sec: 0, gain: 0.24 });
    else if (beat === "shock_reveal") cues.push({ type: "silence_hit", at_offset_sec: 0, gain: 0.28 });
    else cues.push({ type: "whoosh", at_offset_sec: 0, gain: 0.15 });
  }

  if (WAR_RE.test(text)) {
    if (beat === "climax") {
      cues.push({ type: "explosion", at_offset_sec: safeOffset(Math.min(0.65, d * 0.22)), gain: 0.32 });
      cues.push({ type: "distant_artillery", at_offset_sec: safeOffset(Math.min(2.1, d * 0.58)), gain: 0.22 });
    } else {
      cues.push({ type: "distant_artillery", at_offset_sec: safeOffset(Math.min(1.1, d * 0.35)), gain: 0.18 });
    }
  } else if (beat === "hook") {
    cues.push({ type: "boom", at_offset_sec: 0.05, gain: styleId === "documentary" ? 0.26 : 0.2 });
  } else if (beat === "shock_reveal") {
    cues.push({ type: "heartbeat", at_offset_sec: safeOffset(0.25), gain: 0.22 });
    cues.push({ type: "boom", at_offset_sec: safeOffset(Math.min(1.0, d * 0.32)), gain: 0.25 });
  }

  if (visualMode === "archival_photo" || visualMode === "archival_video") {
    cues.push({ type: "camera_shutter", at_offset_sec: 0.08, gain: 0.16 });
  } else if (visualMode === "dossier_clipping") {
    cues.push({ type: "paper_tear", at_offset_sec: 0.06, gain: 0.18 });
    cues.push({ type: "typewriter", at_offset_sec: safeOffset(0.35), gain: 0.14 });
  } else if (visualMode === "ascii_terminal" || TECH_RE.test(text)) {
    cues.push({ type: "glitch", at_offset_sec: safeOffset(0.12), gain: 0.14 });
  } else if (visualMode === "data_chart" || visualMode === "whiteboard_draw") {
    cues.push({ type: "pop", at_offset_sec: safeOffset(0.22), gain: 0.14 });
  }

  if (cues.length === 0) cues.push({ type: "pop", at_offset_sec: 0.1, gain: 0.12 });
  return cues.slice(0, 4);
}

function chooseCameraMove(visualMode, beat, idx) {
  if (beat === "climax") return "zoom_punch";
  if (beat === "aftermath" || beat === "reflection") return "pull_out";
  if (visualMode === "archival_photo" || visualMode === "archival_video") {
    return ["push_in", "pan_left", "pan_right", "pull_out"][idx % 4];
  }
  if (visualMode === "vox_map") return idx % 2 === 0 ? "push_in" : "pan_right";
  if (visualMode === "dossier_clipping") return "handheld_subtle";
  if (visualMode === "data_chart" || visualMode === "whiteboard_draw") return "static_hold";
  return "push_in";
}

function chooseTransition(beat, idx, platformId) {
  if (idx === 0) return "hard_cut";
  if (beat === "climax") return "flash_cut";
  if (beat === "aftermath" || beat === "reflection") return "dip_black";
  if (beat === "shock_reveal") return "zoom_cut";
  if (platformId === "tiktok" || platformId === "youtube_shorts" || platformId === "instagram_reels") {
    return idx % 2 === 0 ? "whip_pan" : "hard_cut";
  }
  return "crossfade";
}

function buildSceneSkillStack({ visualMode, sfxCues, styleSkill, platformSkill }) {
  const stack = new Set(["master-director", platformSkill.id, styleSkill.id]);
  if (visualMode === "archival_photo" || visualMode === "archival_video") stack.add("archival-ken-burns");
  if (visualMode === "vox_map") stack.add("map-animation");
  if (visualMode === "dossier_clipping" || visualMode === "timeline_ribbon") stack.add("vox-explainer");
  if (visualMode === "data_chart") stack.add("chart-animation");
  if (visualMode === "whiteboard_draw") stack.add("whiteboard-animation");
  if (visualMode === "kinetic_quote" || visualMode === "keynote_hero") stack.add("kinetic-typography");
  stack.add("color-motion");
  stack.add("caption-animation");
  stack.add("shot-composition");
  stack.add("voice-director");
  stack.add("soundtrack");
  if (sfxCues.length > 0) stack.add("dramatic-sfx");
  return Array.from(stack);
}

/**
 * Apply the Master Director to any normalized `scene.json`.
 * Returns a new scene object with `director_plan` and per-scene `director` attached.
 */
export function applyMasterDirector(scene = {}, overrides = {}) {
  const meta = { ...(scene.meta || {}) };
  const idDna = overrides.identity_dna || meta.identity_dna || scene.identity_dna || null;
  const idDirDna = idDna?.director_dna || null;
  const styleId = idDna?.style || overrides.style || meta.style || "documentary";
  const aspectRatio = idDna?.aspect || idDna?.aspect_ratio || overrides.aspect_ratio || meta.aspect_ratio || "";
  const platformId = normalizePlatformId(idDna?.platform || overrides.platform || meta.platform || "", aspectRatio);

  const scenePromptText = `${meta.title || ""} ${meta.prompt || ""} ${meta.custom_style || ""} ${(Array.isArray(scene.scenes) ? scene.scenes : []).map((x) => `${x.headline || ""} ${x.narration || ""}`).join(" ")}`.trim();
  const stack = resolveExecutableStack({
    platform: platformId,
    style: styleId,
    aspect_ratio: aspectRatio,
    prompt: overrides.prompt || scenePromptText,
    custom_style: overrides.custom_style || meta.custom_style || "",
    music_mood: idDna?.mood || meta.music_mood || "",
    bpm: Number(idDna?.bpm || meta.bpm || 0),
    sfx_intensity: idDna?.sfx_intensity || meta.sfx_intensity || scene.audio?.sfx_intensity || "",
    rhythm: idDna?.rhythm || meta.rhythm || "balanced",
  });
  const { platformSkill, styleSkill, activeSkills, skillSources, skillReasons, promptRules, registryCounts, executableCount } = stack;

  // Enforce platform geometry and locked Saved Channel Identity DNA
  meta.platform = platformSkill.id;
  meta.aspect_ratio = idDna?.aspect || idDna?.aspect_ratio || platformSkill.platform_rules.aspect_ratio;
  meta.style = styleSkill.id;
  meta.music_mood = idDna?.mood || idDna?.music_mood || scene.audio?.music_mood || meta.music_mood || styleSkill.default_music_mood;
  meta.bpm = Number(idDna?.bpm || scene.audio?.bpm || meta.bpm || styleSkill.default_bpm);
  meta.sfx_intensity = idDna?.sfx_intensity || scene.audio?.sfx_intensity || meta.sfx_intensity || (platformSkill.audio_rules?.sfx_density === "punchy" ? "rich" : "cinematic");
  if (idDna?.rhythm) meta.rhythm = idDna.rhythm;
  if (idDna?.archive_resources && typeof idDna.archive_resources === "object") {
    meta.archive_resources = {
      enabled: Boolean(idDna.archive_resources.enabled),
      include_photos: Boolean(idDna.archive_resources.include_photos),
      include_videos: Boolean(idDna.archive_resources.include_videos),
    };
  }
  if (idDna?.visual_tokens && typeof idDna.visual_tokens === "object") {
    meta.visual_tokens = {
      bg: idDna.visual_tokens.bg || null,
      accent: idDna.visual_tokens.accent && idDna.visual_tokens.accent !== "auto" ? idDna.visual_tokens.accent : null,
      accent2: idDna.visual_tokens.accent2 || null,
      ink: idDna.visual_tokens.ink || null,
      font: idDna.visual_tokens.font || null,
      film_grain: Number.isFinite(Number(idDna.visual_tokens.film_grain)) ? Number(idDna.visual_tokens.film_grain) : null,
      vignette: Number.isFinite(Number(idDna.visual_tokens.vignette)) ? Number(idDna.visual_tokens.vignette) : null,
      grade: idDna.visual_tokens.grade || styleSkill.grade || "default",
      palette: idDna.visual_tokens.palette || styleSkill.id,
    };
  }
  if (idDna) {
    meta.identity_dna = idDna;
  }
  if (styleSkill.solo_only) {
    meta.multi_speaker = false;
    meta.dialect = idDna?.dialect ? normalizeDialectCode(idDna.dialect) : styleSkill.voice_defaults.dialect;
    meta.archetype = idDna?.archetype ? sanitizeArchetype(idDna.archetype) : styleSkill.voice_defaults.archetype;
    if (idDna?.voice_persona && String(idDna.voice_persona).includes("_")) {
      const vp = String(idDna.voice_persona).toLowerCase().trim().split("_");
      meta.dialect = normalizeDialectCode(vp[0] || meta.dialect);
      meta.archetype = sanitizeArchetype(vp.slice(1).join("_") || meta.archetype);
    }
    const lockedPersona = resolveCuratedVoicePersona(meta.dialect, meta.archetype);
    meta.voice_persona = lockedPersona.id;
    meta.narrator_label_ar = idDna?.narrator_label_ar || lockedPersona.label_ar || styleSkill.voice_defaults.narrator_label_ar;
    delete meta.cast;
    delete meta.cast_preset;
  } else if (idDna) {
    if (idDna.dialect) meta.dialect = normalizeDialectCode(idDna.dialect);
    if (idDna.archetype) meta.archetype = sanitizeArchetype(idDna.archetype);
    if (idDna.voice_persona) meta.voice_persona = idDna.voice_persona;
  }

  // Deterministic identity pools for camera moves & transitions
  const idCamPool = Array.isArray(idDirDna?.camera_move_pool) && idDirDna.camera_move_pool.length > 0
    ? idDirDna.camera_move_pool
    : (idDirDna?.preferred_camera_move ? [idDirDna.preferred_camera_move] : null);
  const idTransPool = Array.isArray(idDirDna?.transition_pool) && idDirDna.transition_pool.length > 0
    ? idDirDna.transition_pool
    : (idDirDna?.preferred_transition ? [idDirDna.preferred_transition] : null);

  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];
  const total = scenes.length;
  const emotionalArc = [];
  const directedScenes = [];

  const globalTitleText = `${meta.title || ""} ${scenes.map((x) => `${x.headline || ""} ${x.narration || ""}`).join(" ")}`;
  const globalIsHistorical = /(world war|wwii|ww2|wwi|ww1|الحرب العالمية|1939|1941|1944|1945|1914|1918|تاريخ|التاريخ)/.test(globalTitleText.toLowerCase());
  const globalAnchor = /(world war ii|world war 2|wwii|ww2|الحرب العالمية الثانية|1939|1944|1945)/i.test(globalTitleText)
    ? "World War II"
    : /(world war i|world war 1|wwi|ww1|الحرب العالمية الأولى|1914|1918)/i.test(globalTitleText)
    ? "World War I"
    : "";

  for (let i = 0; i < total; i++) {
    const s = scenes[i];
    const text = `${s.headline || ""} ${s.narration || s.text || s.line || ""}`.trim();
    const startSec = Number(s.start_sec) || 0;
    const endSec = Math.max(startSec + 1, Number(s.end_sec) || startSec + 4);
    const durSec = endSec - startSec;
    const hasRealMedia = Boolean(
      s.media_asset && (s.media_asset.poster_path || s.media_asset.local_path || s.media_asset.url)
    );
    const mediaType = s.media_asset?.type || s.media_type || "image";

    const { beat, intensity } = classifyNarrativeBeat(i, total, text, styleSkill.id);
    const visual_mode = chooseVisualMode(s, i, total, styleSkill, text, hasRealMedia, mediaType);
    const voice_direction = chooseVoiceDirection({ beat, intensity, text, styleSkill, platformSkill, idx: i, total, identityDna: idDna });
    const music_cue = chooseMusicCue({ beat, intensity, platformSkill, idx: i, total, identityDna: idDna });
    const sfx_cues = chooseSfxCues({ beat, visualMode: visual_mode, text, idx: i, durSec, styleId: styleSkill.id });
    const camera_move = idCamPool ? idCamPool[i % idCamPool.length] : chooseCameraMove(visual_mode, beat, i);
    const transition_in = i === 0 ? "hard_cut" : (idTransPool ? idTransPool[(i - 1) % idTransPool.length] : chooseTransition(beat, i, platformSkill.id));
    const skill_stack = buildSceneSkillStack({ visualMode: visual_mode, sfxCues: sfx_cues, styleSkill, platformSkill });

    const eraMeta = classifySceneEra(text, meta.title || "", globalIsHistorical, globalAnchor);
    const reason = `${beat} (${Math.round(intensity * 100)}%) → ${visual_mode}, cam=${camera_move}, voice=${voice_direction.emotion}@${voice_direction.speed}x, music=${music_cue.curve}`;

    emotionalArc.push({ scene_index: i + 1, narrative_beat: beat, intensity, emotion: voice_direction.emotion, music_curve: music_cue.curve });

    directedScenes.push({
      ...s,
      emotion: voice_direction.emotion,
      sfx: sfx_cues[0]?.type || s.sfx || "whoosh",
      director: {
        skill_stack,
        visual_mode,
        voice_direction,
        music_cue,
        sfx_cues,
        camera_move,
        transition_in,
        narrative_beat: beat,
        era_mode: eraMeta.era_mode,
        era_range: eraMeta.era_range,
        era_query_anchor: eraMeta.era_query_anchor,
        intensity,
        platform_safe_zone: platformSkill.platform_rules.safe_zone,
        film_direction: {
          act: i === 0 ? "Act I — Hook" : i === total - 1 ? "Act III — Resolution" : beat === "climax" ? "Act II — Climax" : "Act II — Escalation",
          audio_cut: beat === "shock_reveal" || beat === "climax" ? "j_cut_lead_200ms" : beat === "aftermath" ? "l_cut_trail_350ms" : "clean_sync",
          focal_rule: platformSkill.platform_rules.aspect_ratio === "9:16" ? "upper_center_safe_grid" : "rule_of_thirds",
          montage_note: beat === "climax" ? "contrast_high_energy_against_next_silence" : "continuity_flow",
        },
        reason,
      },
    });
  }

  const director_plan = {
    identity_applied: idDna ? {
      id: idDna.id || null,
      name: idDna.name || "",
      source: idDna.source || "manual",
      style: meta.style,
      platform: meta.platform,
      aspect_ratio: meta.aspect_ratio,
      voice_persona: meta.voice_persona || resolveCuratedVoicePersona(meta.dialect || styleSkill.voice_defaults?.dialect || "ms", meta.archetype || styleSkill.voice_defaults?.archetype || "doc").id,
      dialect: meta.dialect || styleSkill.voice_defaults?.dialect || "ms",
      rhythm: meta.rhythm || "balanced",
      music_mood: meta.music_mood,
      bpm: meta.bpm,
      sfx_intensity: meta.sfx_intensity,
      archive_resources: meta.archive_resources || null,
      visual_tokens: meta.visual_tokens || null,
      camera_move_pool: idCamPool || null,
      transition_pool: idTransPool || null,
      visual_mode_mix: idDirDna?.visual_mode_mix || null,
      music_cue_profile: idDirDna?.music_cue_profile || null,
      voice_baseline: idDna.voice_baseline || idDirDna?.voice_direction_baseline || null,
    } : null,
    version: "8.7.0",
    director_skill: "master-director",
    generated_at: new Date().toISOString(),
    platform_skill: {
      id: platformSkill.id,
      name_ar: platformSkill.name_ar,
      ...platformSkill.platform_rules,
    },
    style_skill: {
      id: styleSkill.id,
      name_ar: styleSkill.name_ar,
      visual_engine: styleSkill.visual_engine,
      grade: styleSkill.grade,
      grain: styleSkill.grain,
      vignette: styleSkill.vignette,
      solo_only: Boolean(styleSkill.solo_only),
      bpm: meta.bpm,
      music_mood: meta.music_mood,
    },
    active_skills: activeSkills,
    skill_sources: skillSources,
    skill_reasons: skillReasons,
    prompt_rules: promptRules,
    emotional_arc: emotionalArc,
    registry_honesty: {
      ...registryCounts,
      runtime_executable_skills: executableCount,
      note: "145 JSON rules + 1 MD guide live in skills-registry/ for prompt guidance; runtime hooks execute live in skill-runtime.js, director.js, voice.js, audio.js, and template.html.",
    },
  };

  return {
    ...scene,
    meta,
    audio: {
      ...(scene.audio || {}),
      music_mood: scene.audio?.music_mood || meta.music_mood,
      bpm: Number(scene.audio?.bpm || meta.bpm),
      sfx_intensity: idDna?.sfx_intensity || scene.audio?.sfx_intensity || meta.sfx_intensity || (platformSkill.audio_rules?.sfx_density === "punchy" ? "rich" : "cinematic"),
      loudness_target_lufs: platformSkill.platform_rules.loudness_lufs,
    },
    director_plan,
    scenes: directedScenes,
  };
}
