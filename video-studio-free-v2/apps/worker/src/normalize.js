const SCENE_ARRAY_KEYS = new Set([
  "scenes", "script_lines", "beats", "script", "segments", "shots", "slides", "frames", "timeline",
]);

function isSceneLike(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  return Boolean(
    item.narration || item.text || item.line || item.headline ||
    item.voiceover || item.caption || item.on_screen || item.visual ||
    item.start_sec !== undefined || item.start !== undefined
  );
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

  let cursor = 0;
  const scenes = rawScenes.map((s, idx) => {
    const startRaw = Number(s?.start_sec ?? s?.start);
    const start = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : cursor;
    const endRaw = Number(s?.end_sec ?? s?.end);
    const durFallback = Number(fallbackMeta.duration_sec) && rawScenes.length > 0
      ? Math.max(3, Math.round(Number(fallbackMeta.duration_sec) / rawScenes.length))
      : 4;
    const end = Number.isFinite(endRaw) && endRaw > start ? endRaw : start + durFallback;
    cursor = end;
    const narration = String(s?.narration || s?.voiceover || s?.text || s?.line || s?.caption || s?.headline || `مشهد ${idx + 1}`).trim();
    return {
      id: String(s?.id || `s${idx + 1}`),
      start_sec: start,
      end_sec: end,
      speaker: String(s?.speaker || "host"),
      narration,
      on_screen: String(s?.on_screen || s?.visual || ""),
      headline: String(s?.headline || narration.slice(0, 48)),
      visual_type: String(s?.visual_type || metaSrc.style || fallbackMeta.style || "kinetic-promo"),
      sfx: String(s?.sfx || "none"),
      interrupt: String(s?.interrupt || "none"),
      expression: String(s?.expression || "neutral"),
      palette: Array.isArray(s?.palette) ? s.palette : ["#0B0F14", "#141A23", "#B4FF39"],
    };
  });

  const aspect = ["9:16", "16:9", "1:1"].includes(metaSrc.aspect_ratio || fallbackMeta.aspect_ratio)
    ? (metaSrc.aspect_ratio || fallbackMeta.aspect_ratio) : "9:16";
  const width = Number(metaSrc.width) >= 320 ? Number(metaSrc.width) : (aspect === "16:9" ? 1920 : 1080);
  const height = Number(metaSrc.height) >= 180 ? Number(metaSrc.height) : (aspect === "9:16" ? 1920 : 1080);
  const fpsRaw = Number(metaSrc.fps || fallbackMeta.fps);
  const fps = [24, 30, 60].includes(fpsRaw) ? fpsRaw : 30;
  const computedDur = scenes.length > 0 ? Math.max(3, Math.ceil(scenes[scenes.length - 1].end_sec)) : 0;
  const rawDur = Number(metaSrc.duration_sec || fallbackMeta.duration_sec);
  const duration_sec = computedDur > 0 ? computedDur : (Number.isFinite(rawDur) && rawDur >= 3 ? rawDur : 15);

  return {
    meta: {
      title: String(metaSrc.title || inner.title || root.title || fallbackMeta.title || "StudioFlow Video"),
      platform: String(metaSrc.platform || fallbackMeta.platform || "instagram"),
      style: String(metaSrc.style || fallbackMeta.style || "kinetic-promo"),
      custom_style: String(metaSrc.custom_style || fallbackMeta.custom_style || ""),
      aspect_ratio: aspect, width, height, fps, duration_sec,
      dialect: String(metaSrc.dialect || fallbackMeta.dialect || "eg"),
      archetype: String(metaSrc.archetype || fallbackMeta.archetype || "teach"),
      captions: String(metaSrc.captions || fallbackMeta.captions || "rtl_karaoke"),
      brand_preset: String(metaSrc.brand_preset || fallbackMeta.brand_preset || "none"),
      no_prices_rule: Boolean(metaSrc.no_prices_rule || metaSrc.madar_no_prices || fallbackMeta.no_prices_rule),
    },
    audio: {
      music_mood: String(audioSrc.music_mood || "ambient_clean"),
      bpm: Number(audioSrc.bpm) || 100,
      sfx_enabled: audioSrc.sfx_enabled !== false,
    },
    scenes,
  };
}
