/**
 * Normalizes LLM output & user-edited scene payloads into a valid scene.json contract.
 * Prevents "scenes must be a non-empty array" and missing end_sec ("undefineds").
 */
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
      text: raw?.text || raw?.narration || raw?.headline || "",
      on_screen: raw?.on_screen || raw?.visual || "",
      sfx: raw?.sfx || "none",
      interrupt: raw?.interrupt || "none",
    };
  });
}

export function normalizeSceneJson(input, fallbackMeta = {}) {
  let obj = input && typeof input === "object" ? { ...input } : {};
  if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.scenes)) {
    obj = obj.data;
  }
  if (obj.scene_json && typeof obj.scene_json === "object") {
    const outerLines = Array.isArray(obj.script_lines) ? obj.script_lines : Array.isArray(obj.beats) ? obj.beats : [];
    const inner = obj.scene_json;
    obj = { ...inner };
    if ((!Array.isArray(obj.scenes) || obj.scenes.length === 0) && outerLines.length > 0) {
      obj.scenes = outerLines;
    }
  }

  let rawScenes =
    Array.isArray(obj.scenes) && obj.scenes.length > 0
      ? obj.scenes
      : Array.isArray(obj.script_lines) && obj.script_lines.length > 0
        ? obj.script_lines
        : Array.isArray(obj.beats) && obj.beats.length > 0
          ? obj.beats
          : Array.isArray(obj.script) && obj.script.length > 0
            ? obj.script
            : [];

  if (rawScenes.length === 0 && (obj.title || fallbackMeta.title)) {
    rawScenes = [{ id: "s1", start_sec: 0, end_sec: 5, speaker: "host", narration: obj.title || fallbackMeta.title, on_screen: "Title card" }];
  }

  let cursor = 0;
  const scenes = rawScenes.map((s, idx) => {
    const startRaw = Number(s?.start_sec ?? s?.start);
    const start = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : cursor;
    const endRaw = Number(s?.end_sec ?? s?.end);
    const end = Number.isFinite(endRaw) && endRaw > start ? endRaw : start + 4;
    cursor = end;
    const narration = String(s?.narration || s?.text || s?.line || s?.headline || `مشهد ${idx + 1}`).trim();
    return {
      id: String(s?.id || `s${idx + 1}`),
      start_sec: start,
      end_sec: end,
      speaker: String(s?.speaker || "host"),
      narration,
      on_screen: String(s?.on_screen || s?.visual || ""),
      headline: String(s?.headline || narration.slice(0, 48)),
      visual_type: String(s?.visual_type || obj.meta?.style || fallbackMeta.style || "dark-comedy"),
      sfx: String(s?.sfx || "none"),
      interrupt: String(s?.interrupt || "none"),
      expression: String(s?.expression || "neutral"),
      palette: Array.isArray(s?.palette) ? s.palette : ["#0B0F14", "#141A23", "#B4FF39"],
    };
  });

  const aspect = ["9:16", "16:9", "1:1"].includes(obj.meta?.aspect_ratio || fallbackMeta.aspect_ratio)
    ? (obj.meta?.aspect_ratio || fallbackMeta.aspect_ratio)
    : "9:16";
  const width = Number(obj.meta?.width) >= 320 ? Number(obj.meta.width) : (aspect === "16:9" ? 1920 : 1080);
  const height = Number(obj.meta?.height) >= 180 ? Number(obj.meta.height) : (aspect === "9:16" ? 1920 : 1080);
  const fpsRaw = Number(obj.meta?.fps || fallbackMeta.fps);
  const fps = [24, 30, 60].includes(fpsRaw) ? fpsRaw : 30;
  const computedDur = scenes.length > 0 ? Math.max(3, Math.ceil(scenes[scenes.length - 1].end_sec)) : 15;
  const rawDur = Number(obj.meta?.duration_sec || fallbackMeta.duration_sec);
  const duration_sec = Number.isFinite(rawDur) && rawDur >= 3 && rawDur <= 600 ? rawDur : Math.min(600, computedDur);

  return {
    meta: {
      title: String(obj.meta?.title || obj.title || fallbackMeta.title || "StudioFlow Video"),
      platform: String(obj.meta?.platform || fallbackMeta.platform || "instagram"),
      style: String(obj.meta?.style || fallbackMeta.style || "dark-comedy"),
      custom_style: String(obj.meta?.custom_style || fallbackMeta.custom_style || ""),
      aspect_ratio: aspect,
      width,
      height,
      fps,
      duration_sec,
      dialect: String(obj.meta?.dialect || fallbackMeta.dialect || "eg"),
      archetype: String(obj.meta?.archetype || fallbackMeta.archetype || "comedy"),
      captions: String(obj.meta?.captions || fallbackMeta.captions || "rtl_karaoke"),
      brand_preset: String(obj.meta?.brand_preset || fallbackMeta.brand_preset || "none"),
      no_prices_rule: Boolean(obj.meta?.no_prices_rule || obj.meta?.madar_no_prices || fallbackMeta.no_prices_rule),
    },
    audio: {
      music_mood: String(obj.audio?.music_mood || "ambient_clean"),
      bpm: Number(obj.audio?.bpm) || 100,
      sfx_enabled: obj.audio?.sfx_enabled !== false,
    },
    scenes,
  };
}
