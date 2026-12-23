import { applyMasterDirector } from "./director.js";
function trimArabicWords(str, maxLen = 58) {
  const s = String(str || "").replace(/\s+/g, " ").trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const sp = cut.lastIndexOf(" ");
  return (sp > 16 ? cut.slice(0, sp) : cut).trim();
}

/**
 * StudioFlow AI v5.1 — Normalizes LLM output & user-edited scene payloads into valid scene.json.
 *   - Recursively selects the LONGEST array of scene-like objects across all aliases
 *   - Hard Arabic deduplication (drops verbatim & >=0.85 Jaccard near-duplicates, incl. first==last!)
 *   - Multi-character Cast Config (2–4 distinct characters) + speaker ID mapping
 *   - Rhythm timing bounds (slow / balanced / fast / dynamic)
 *   - Hybrid multi-style mixing with SHARED unified palette lock & distinct visual_type per scene
 *   - 8 platform presets (including 4:5 LinkedIn Feed) + safe zones
 */
import { deduplicateScenes } from "./script-qa.js";
import {
  getPlatformSpec,
  applyRhythmTiming,
  assignHybridStyles,
  getRhythmSpec,
  isMultiSpeakerStyle,
  normalizeCast,
} from "./studio-catalog.js";

const SCENE_ARRAY_KEYS = new Set([
  "scenes", "script_lines", "beats", "script",
  "segments", "shots", "slides", "frames", "timeline",
]);

const PLACEHOLDER_SCENE_RE = /^(?:مشهد|المشهد|لقطة|فقرة|scene|shot|slide|frame|beat)\s*#?\d{1,3}\s*[:.-]?$/i;

function isPlaceholderText(str) {
  const s = String(str || "").replace(/\s+/g, " ").trim();
  if (!s) return true;
  return PLACEHOLDER_SCENE_RE.test(s);
}

function isSceneLike(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const primaryText = String(
    item.narration || item.voiceover || item.text || item.line ||
    item.caption || item.headline || ""
  ).trim();
  if (!primaryText || isPlaceholderText(primaryText)) return false;
  return true;
}

function collectCandidateArrays(root, out = [], depth = 0) {
  if (!root || typeof root !== "object" || depth > 4) return out;
  for (const [k, v] of Object.entries(root)) {
    if (Array.isArray(v) && v.length > 0 && (SCENE_ARRAY_KEYS.has(k.toLowerCase()) || v.every(isSceneLike))) {
      const valid = v.filter(isSceneLike);
      if (valid.length > 0) out.push(valid);
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      collectCandidateArrays(v, out, depth + 1);
    }
  }
  return out;
}

export function normalizeLinesTiming(lines = [], defaultDur = 4) {
  let cursor = 0;
  return lines.map((raw, idx) => {
    const startRaw = Number(raw?.start_sec ?? raw?.start);
    const start = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : cursor;
    const endRaw = Number(raw?.end_sec ?? raw?.end);
    const end = Number.isFinite(endRaw) && endRaw > start ? endRaw : start + defaultDur;
    cursor = end;
    return {
      ...raw,
      id: raw?.id ?? idx + 1,
      start_sec: start,
      end_sec: end,
      speaker: raw?.speaker || "host",
      emotion: raw?.emotion || raw?.expression || "neutral",
      text: raw?.text || raw?.narration || raw?.voiceover || raw?.line || raw?.headline || "",
      on_screen: raw?.on_screen || raw?.visual || "",
      sfx: raw?.sfx || "none",
      interrupt: raw?.interrupt || "none",
    };
  });
}

export function normalizeSceneJson(input, fallbackMeta = {}) {
  const root = input && typeof input === "object" ? input : {};
  const inner =
    root.scene_json && typeof root.scene_json === "object"
      ? root.scene_json
      : root.data && typeof root.data === "object" && root.data.scene_json && typeof root.data.scene_json === "object"
        ? root.data.scene_json
        : root.data && typeof root.data === "object"
          ? root.data
          : root;

  const candidates = collectCandidateArrays(root, []);
  candidates.sort((a, b) => b.length - a.length);
  const rawScenes = candidates[0] || [];

  const metaSrc = inner.meta && typeof inner.meta === "object" ? inner.meta : (root.meta && typeof root.meta === "object" ? root.meta : {});
  const audioSrc = inner.audio && typeof inner.audio === "object" ? inner.audio : (root.audio && typeof root.audio === "object" ? root.audio : {});

  const rawMapped = rawScenes
    .map((s) => {
      const narration = String(s?.narration || s?.voiceover || s?.text || s?.line || s?.caption || s?.headline || "").trim();
      const rawHeadline = String(s?.headline || "").trim();
      const headline = trimArabicWords(!isPlaceholderText(rawHeadline) ? rawHeadline : narration, 58);
      return {
        ...s,
        narration,
        headline,
      };
    })
    .filter((s) => !isPlaceholderText(s.narration) && s.narration.length >= 2);

  const deduped = fallbackMeta.skip_dedup
    ? { scenes: rawMapped, duplicateCount: 0 }
    : deduplicateScenes(rawMapped, 0.85);

  const primaryStyle = String(metaSrc.style || fallbackMeta.style || "kinetic-promo");
  const secondaryStyles = metaSrc.secondary_styles || fallbackMeta.secondary_styles || [];
  const hasDialogueStyle = isMultiSpeakerStyle(primaryStyle) || secondaryStyles.some((s) => isMultiSpeakerStyle(s));
  const rawCast = inner.cast || metaSrc.cast || root.cast || fallbackMeta.cast;
  const castPreset = String(metaSrc.cast_preset || fallbackMeta.cast_preset || "");
  const multiSpeaker = Boolean(
    hasDialogueStyle ||
    metaSrc.multi_speaker ||
    fallbackMeta.multi_speaker ||
    (Array.isArray(rawCast) && rawCast.length >= 2)
  );
  const isDocStyle = ["documentary", "vox-map", "parallax-depth-3d"].includes(primaryStyle.toLowerCase());
  const rawDialect = String(metaSrc.dialect || fallbackMeta.dialect || (isDocStyle ? "ms" : "eg")).toLowerCase();
  const dialect = isDocStyle ? "ms" : (rawDialect === "msa" ? "ms" : rawDialect);
  const mediaMode = String(metaSrc.media_mode || fallbackMeta.media_mode || "auto").toLowerCase();
  const allowArchival = metaSrc.allow_archival_footage !== undefined ? Boolean(metaSrc.allow_archival_footage) : (fallbackMeta.allow_archival_footage !== undefined ? Boolean(fallbackMeta.allow_archival_footage) : mediaMode !== "graphics_only");
  const hostArchetype = isDocStyle ? "doc" : String(metaSrc.archetype || fallbackMeta.archetype || "teach");
  const guestArchetype = String(metaSrc.guest_archetype || fallbackMeta.guest_archetype || "story");

  const cast = multiSpeaker
    ? normalizeCast(rawCast, {
        castPreset: castPreset || (primaryStyle === "debate-clash" ? "debate_two" : primaryStyle === "comedy-duo" ? "comedy_friends" : "host_guest"),
        defaultDialect: dialect,
        hostArchetype,
        guestArchetype,
        requireMulti: true,
      })
    : [];

  const platformKey = String(metaSrc.platform || fallbackMeta.platform || "instagram-reels");
  const pSpec = getPlatformSpec(platformKey);
  const rhythm = String(fallbackMeta.rhythm || metaSrc.rhythm || "balanced");
  const aspect = ["9:16", "16:9", "1:1", "4:5"].includes(metaSrc.aspect_ratio || fallbackMeta.aspect_ratio)
    ? (metaSrc.aspect_ratio || fallbackMeta.aspect_ratio)
    : pSpec.aspect_ratio;
  const width = aspect === "16:9" ? 1920 : 1080;
  const height = aspect === "9:16" ? 1920 : (aspect === "4:5" ? 1350 : 1080);
  const fpsRaw = Number(metaSrc.fps || fallbackMeta.fps);
  const fps = [24, 30, 60].includes(fpsRaw) ? fpsRaw : 30;

  let cursor = 0;
  let scenes = deduped.scenes.map((s, idx) => {
    const startRaw = Number(s?.start_sec ?? s?.start);
    const start = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : cursor;
    const endRaw = Number(s?.end_sec ?? s?.end);
    const durFallback = getRhythmSpec(rhythm).target_sec;
    const end = Number.isFinite(endRaw) && endRaw > start ? endRaw : start + durFallback;
    cursor = end;

    // Resolve speaker strictly to cast[].id when multi-speaker is active
    let speaker = String(s?.speaker || "host").toLowerCase().trim();
    if (cast.length >= 2) {
      const exact = cast.find((c) => c.id.toLowerCase() === speaker);
      const byRole = cast.find((c) => c.role.toLowerCase() === speaker);
      speaker = exact ? exact.id : (byRole ? byRole.id : cast[idx % cast.length].id);
    }

    const emotion = String(s?.emotion || s?.expression || "neutral").trim();
    return {
      id: String(s?.id || `s${idx + 1}`),
      start_sec: start,
      end_sec: end,
      speaker,
      emotion,
      broll_query: String(s?.broll_query || s?.media_query || "").trim().slice(0, 120),
      media_type: ["video","image","auto","none"].includes(String(s?.media_type || "").toLowerCase()) ? String(s.media_type).toLowerCase() : "auto",
      broll_preference: String(s?.broll_preference || "").trim().slice(0, 80),
      narration: s.narration,
      on_screen: String(s?.on_screen || s?.visual || ""),
      headline: s.headline,
      visual_type: String(s?.visual_type || ""),
      ...(typeof s?.custom_svg === "string" && s.custom_svg.trim() ? { custom_svg: s.custom_svg.trim() } : {}),
      sfx: String(s?.sfx || "none"),
      interrupt: String(s?.interrupt || "none"),
      expression: emotion,
    };
  });

  // Cohesive hybrid styles + distinct visual_type per scene (never raw "documentary" on every card!)
  const hybrid = assignHybridStyles(scenes, {
    primaryStyle,
    secondaryStyles,
    autoMix: Boolean(metaSrc.auto_mix_styles || fallbackMeta.auto_mix_styles),
  });

  // Apply rhythm pacing bounds (slow / balanced / fast / dynamic)
  scenes = applyRhythmTiming(hybrid.scenes, rhythm);

  // Respect explicit target duration (e.g. 30s) cleanly so phantom over-expansion doesn't happen
  const rawDur = Number(metaSrc.duration_sec || fallbackMeta.duration_sec);
  const targetDur = Number.isFinite(rawDur) && rawDur >= 3 && rawDur <= 1800 ? rawDur : 0;
  if (targetDur > 0 && scenes.length > 0) {
    const curTotal = Number(scenes[scenes.length - 1].end_sec || 0);
    if (curTotal > targetDur * 1.18) {
      const scale = targetDur / curTotal;
      let scCursor = 0;
      scenes = scenes.map((s) => {
        const d = Math.max(2.0, (Number(s.end_sec) - Number(s.start_sec)) * scale);
        const start_sec = Number(scCursor.toFixed(2));
        const end_sec = Number((scCursor + d).toFixed(2));
        scCursor = end_sec;
        return { ...s, start_sec, end_sec };
      });
    }
  }

  const computedDur = scenes.length > 0 ? Math.max(3, Math.ceil(scenes[scenes.length - 1].end_sec)) : 0;
  const duration_sec = computedDur > 0 ? computedDur : (targetDur || 15);
  const sfxLevel = String(audioSrc.sfx_intensity || fallbackMeta.sfx_intensity || "subtle");

  return applyMasterDirector({
    meta: {
      title: String(metaSrc.title || inner.title || root.title || fallbackMeta.title || "StudioFlow Video"),
      platform: platformKey,
      style: primaryStyle,
      primary_style: hybrid.primary_style,
      active_styles: hybrid.active_styles,
      palette_lock: hybrid.palette_lock,
      custom_style: String(metaSrc.custom_style || fallbackMeta.custom_style || ""),
      aspect_ratio: aspect,
      width,
      height,
      fps,
      duration_sec,
      dialect,
      archetype: hostArchetype,
      multi_speaker: multiSpeaker,
      guest_archetype: guestArchetype,
      media_mode: mediaMode,
      allow_archival_footage: allowArchival,
      archive_resources: metaSrc.archive_resources || fallbackMeta.archive_resources || { enabled: allowArchival, include_photos: true, include_videos: true },
      cast_preset: castPreset,
      cast,
      captions: String(metaSrc.captions || fallbackMeta.captions || "rtl_karaoke"),
      rhythm,
      rhythm_spec: getRhythmSpec(rhythm),
      safe_zone: { top: pSpec.safe_top, bottom: pSpec.safe_bottom, x: pSpec.safe_x },
      brand_preset: String(metaSrc.brand_preset || fallbackMeta.brand_preset || "none"),
      no_prices_rule: Boolean(metaSrc.no_prices_rule || metaSrc.madar_no_prices || fallbackMeta.no_prices_rule),
      duplicates_removed: deduped.duplicateCount || 0,
    },
    audio: {
      music_mood: String(audioSrc.music_mood || fallbackMeta.music_mood || "documentary_drone"),
      bpm: Number(audioSrc.bpm || fallbackMeta.bpm) || 100,
      sfx_intensity: sfxLevel,
      sfx_enabled: sfxLevel !== "off",
    },
    ...(cast.length > 0 ? { cast } : {}),
    scenes,
  });
}
