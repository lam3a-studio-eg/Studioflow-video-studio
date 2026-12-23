/**
 * StudioFlow AI v5 — Long-Form Documentary & Selective Revision Helpers.
 * Handles:
 *   - Chapter planning (5 chapters for 10m, 8 for 15m, 10 for 20m)
 *   - Seamless chapter merging with continuous global timestamps
 *   - Selective scene revision patching (preserves untouched scenes verbatim)
 *   - GitHub Actions workflow_dispatch 65KB payload guard
 */

export const DISPATCH_SAFE_B64_LIMIT = 55000;

export function planChapters(durationSec = 600) {
  const dur = Math.max(60, Math.min(1800, Number(durationSec) || 600));
  let count;
  if (dur <= 180) count = 1;
  else if (dur <= 600) count = 5;   // 10m -> 5 chapters (~2m each)
  else if (dur <= 900) count = 8;   // 15m -> 8 chapters (~1.88m each)
  else if (dur <= 1200) count = 10; // 20m -> 10 chapters (~2m each)
  else count = Math.ceil(dur / 120);

  const perChapter = Math.floor(dur / count);
  const chapters = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    const chDur = isLast ? dur - cursor : perChapter;
    chapters.push({
      chapter_index: i + 1,
      total_chapters: count,
      target_duration_sec: chDur,
      start_sec: cursor,
      end_sec: cursor + chDur,
    });
    cursor += chDur;
  }
  return chapters;
}

export function mergeChapterScenes(chaptersData = [], baseMeta = {}) {
  const mergedScenes = [];
  let cursor = 0;
  for (let ci = 0; ci < chaptersData.length; ci++) {
    const ch = chaptersData[ci] || {};
    const chIndex = Number(ch.chapter_index) || ci + 1;
    const chTitle = String(ch.title || ch.chapter_title || `الفصل ${chIndex}`);
    const scenes = Array.isArray(ch.scenes) ? ch.scenes : [];
    for (let si = 0; si < scenes.length; si++) {
      const s = scenes[si];
      const rawStart = Number(s?.start_sec);
      const rawEnd = Number(s?.end_sec);
      const segDur = Number.isFinite(rawEnd) && Number.isFinite(rawStart) && rawEnd > rawStart
        ? rawEnd - rawStart
        : 6;
      const start_sec = Number(cursor.toFixed(2));
      const end_sec = Number((cursor + segDur).toFixed(2));
      cursor = end_sec;
      mergedScenes.push({
        ...s,
        id: `ch${chIndex}_s${si + 1}`,
        chapter_index: chIndex,
        chapter_title: chTitle,
        start_sec,
        end_sec,
      });
    }
  }

  const aspect = ["9:16", "16:9", "1:1"].includes(baseMeta.aspect_ratio) ? baseMeta.aspect_ratio : "16:9";
  const width = aspect === "16:9" ? 1920 : 1080;
  const height = aspect === "9:16" ? 1920 : 1080;
  const duration_sec = mergedScenes.length > 0 ? Math.max(3, Math.ceil(cursor)) : Number(baseMeta.duration_sec) || 600;

  return {
    meta: {
      title: String(baseMeta.title || "وثائقي StudioFlow"),
      platform: String(baseMeta.platform || "youtube"),
      style: String(baseMeta.style || "documentary"),
      custom_style: String(baseMeta.custom_style || ""),
      aspect_ratio: aspect,
      width,
      height,
      fps: [24, 30, 60].includes(Number(baseMeta.fps)) ? Number(baseMeta.fps) : 30,
      duration_sec,
      dialect: String(baseMeta.dialect || "ms"),
      archetype: String(baseMeta.archetype || "story"),
      captions: String(baseMeta.captions || "rtl_karaoke"),
      brand_preset: String(baseMeta.brand_preset || "none"),
      no_prices_rule: Boolean(baseMeta.no_prices_rule),
      mode: duration_sec > 180 ? "documentary_longform" : "shortform",
    },
    audio: {
      music_mood: String(baseMeta.music_mood || "warm_doc"),
      bpm: Number(baseMeta.bpm) || 92,
      sfx_enabled: true,
    },
    scenes: mergedScenes,
  };
}

/**
 * Applies selective scene edits while preserving every untouched scene VERBATIM.
 */
export function applySelectiveRevision(baseSceneJson, patch = {}) {
  const originalScenes = Array.isArray(baseSceneJson?.scenes) ? baseSceneJson.scenes : [];
  const updates = Array.isArray(patch.updated_scenes) ? patch.updated_scenes : [];
  const removeIds = new Set(Array.isArray(patch.remove_scene_ids) ? patch.remove_scene_ids.map(String) : []);
  const updateMap = new Map();
  for (const u of updates) {
    if (u && u.id !== undefined) updateMap.set(String(u.id), u);
  }

  const changedIds = [];
  let cursor = 0;
  const nextScenes = [];

  for (const orig of originalScenes) {
    const id = String(orig.id);
    if (removeIds.has(id)) {
      changedIds.push(id);
      continue;
    }
    const u = updateMap.get(id);
    const origDur = Math.max(1, (Number(orig.end_sec) || 4) - (Number(orig.start_sec) || 0));
    if (u) {
      changedIds.push(id);
      const uDur = Number(u.duration_sec) > 0
        ? Number(u.duration_sec)
        : (Number.isFinite(Number(u.end_sec)) && Number.isFinite(Number(u.start_sec)) && Number(u.end_sec) > Number(u.start_sec)
          ? Number(u.end_sec) - Number(u.start_sec)
          : origDur);
      const start_sec = Number(cursor.toFixed(2));
      const end_sec = Number((cursor + uDur).toFixed(2));
      cursor = end_sec;
      nextScenes.push({
        ...orig,
        ...(u.headline !== undefined ? { headline: String(u.headline) } : {}),
        ...(u.narration !== undefined ? { narration: String(u.narration) } : {}),
        ...(u.on_screen !== undefined ? { on_screen: String(u.on_screen) } : {}),
        ...(u.visual_type !== undefined ? { visual_type: String(u.visual_type) } : {}),
        ...(u.expression !== undefined ? { expression: String(u.expression) } : {}),
        ...(u.emotion !== undefined ? { emotion: String(u.emotion) } : {}),
        ...(u.visual_mode !== undefined ? { visual_mode: String(u.visual_mode) } : {}),
        ...(u.camera_move !== undefined ? { camera_move: String(u.camera_move) } : {}),
        ...(u.transition_in !== undefined ? { transition_in: String(u.transition_in) } : {}),
        ...(u.music_cue !== undefined ? { music_cue: String(u.music_cue) } : {}),
        ...(u.speaker !== undefined ? { speaker: String(u.speaker) } : {}),
        ...(u.broll_query !== undefined ? { broll_query: String(u.broll_query) } : {}),
        ...(Array.isArray(u.sfx_cues) ? { sfx_cues: u.sfx_cues.map(String).slice(0, 6) } : {}),
        ...(u.director && typeof u.director === "object"
          ? { director: { ...(orig.director || {}), ...u.director } }
          : (u.visual_mode || u.camera_move || u.transition_in || u.music_cue || u.emotion || Array.isArray(u.sfx_cues))
            ? {
                director: {
                  ...(orig.director || {}),
                  ...(u.visual_mode ? { visual_mode: String(u.visual_mode) } : {}),
                  ...(u.camera_move ? { camera_move: String(u.camera_move) } : {}),
                  ...(u.transition_in ? { transition_in: String(u.transition_in) } : {}),
                  ...(u.music_cue ? { music_cue: String(u.music_cue) } : {}),
                  ...(Array.isArray(u.sfx_cues) ? { sfx_cues: u.sfx_cues.map(String).slice(0, 6) } : {}),
                  ...(u.emotion ? { voice_direction: { ...((orig.director && orig.director.voice_direction) || {}), emotion: String(u.emotion) } } : {}),
                },
              }
            : {}),
        start_sec,
        end_sec,
      });
    } else {
      // Preserve untouched scene verbatim (only shifting start/end if an earlier scene changed duration)
      const start_sec = Number(cursor.toFixed(2));
      const end_sec = Number((cursor + origDur).toFixed(2));
      cursor = end_sec;
      nextScenes.push({ ...orig, start_sec, end_sec });
    }
  }

  return {
    changed_scene_ids: changedIds,
    scene_json: {
      ...baseSceneJson,
      meta: {
        ...baseSceneJson.meta,
        ...(patch.meta_updates && typeof patch.meta_updates === "object"
          ? {
              ...(patch.meta_updates.music_mood ? { music_mood: String(patch.meta_updates.music_mood) } : {}),
              ...(Number(patch.meta_updates.bpm) >= 60 && Number(patch.meta_updates.bpm) <= 180 ? { bpm: Math.round(Number(patch.meta_updates.bpm)) } : {}),
              ...(patch.meta_updates.rhythm ? { rhythm: String(patch.meta_updates.rhythm) } : {}),
              ...(patch.meta_updates.sfx_intensity ? { sfx_intensity: String(patch.meta_updates.sfx_intensity) } : {}),
            }
          : {}),
        duration_sec: nextScenes.length > 0 ? Math.max(3, Math.round(cursor * 100) / 100) : baseSceneJson.meta?.duration_sec || 15,
      },
      scenes: nextScenes,
    },
  };
}

export function estimateB64Length(obj) {
  const json = JSON.stringify(obj);
  // UTF-8 byte estimate * 4/3 for base64
  const bytes = new TextEncoder().encode(json).length;
  return Math.ceil((bytes * 4) / 3);
}

export function isPayloadOverDispatchLimit(obj, limit = DISPATCH_SAFE_B64_LIMIT) {
  return estimateB64Length(obj) > limit;
}


export function parseDeterministicRevision(baseSceneJson, feedback = "") {
  const scenes = Array.isArray(baseSceneJson?.scenes) ? baseSceneJson.scenes : [];
  if (scenes.length === 0) return { updated_scenes: [], meta_updates: {}, reply_ar: "" };
  const text = String(feedback || "").trim();
  const lower = text.toLowerCase();

  // Resolve target scene index (1-based in Arabic/English prompts)
  let targetIdx = 0;
  const idxMatch = text.match(/(?:مشهد|المشهد|scene)\s*(?:رقم|#)?\s*(\d+)/i);
  if (idxMatch) {
    targetIdx = Math.max(0, Math.min(scenes.length - 1, Number(idxMatch[1]) - 1));
  } else if (/الأول|الاول|first/i.test(text)) {
    targetIdx = 0;
  } else if (/الثاني|التاني|second/i.test(text)) {
    targetIdx = Math.min(1, scenes.length - 1);
  } else if (/الثالث|التالت|third/i.test(text)) {
    targetIdx = Math.min(2, scenes.length - 1);
  } else if (/الأخير|الاخير|last/i.test(text)) {
    targetIdx = scenes.length - 1;
  }

  const target = scenes[targetIdx];
  const patch = { id: String(target.id) };
  const metaUpdates = {};
  const notes = [];

  // Duration change
  const durMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ثانية|ثوان|ثواني|ث|s|sec)/i);
  if (durMatch) {
    const d = Math.max(2, Math.min(25, Number(durMatch[1])));
    patch.duration_sec = d;
    notes.push(`تعديل مدة المشهد ${targetIdx + 1} إلى ${d}ث`);
  }

  // Headline / caption quote extraction
  const quoteMatch = text.match(/["'«»“”]([^"'«»“”]{2,120})["'«»“”]/);
  if (quoteMatch) {
    const val = quoteMatch[1].trim();
    if (/نطق|سرد|فويس|narration|صوت/i.test(lower)) {
      patch.narration = val;
      notes.push(`تعديل السرد`);
    } else {
      patch.headline = val;
      patch.on_screen = val;
      notes.push(`تعديل العنوان إلى "${val}"`);
    }
  }

  // Transition
  if (/glitch|جليتش|تشويش/i.test(lower)) { patch.transition_in = "glitch_cut"; notes.push("انتقال glitch_cut"); }
  else if (/whip|ويب|خاطف/i.test(lower)) { patch.transition_in = "whip_pan"; notes.push("انتقال whip_pan"); }
  else if (/flash|فلاش|وميض/i.test(lower)) { patch.transition_in = "flash_cut"; notes.push("انتقال flash_cut"); }
  else if (/fade|تلاشي|ناعم/i.test(lower)) { patch.transition_in = "fade"; notes.push("انتقال fade"); }
  else if (/slide|انزلاق/i.test(lower)) { patch.transition_in = "slide_left"; notes.push("انتقال slide_left"); }

  // Camera move
  if (/zoom\s*in|زوم للداخل|تقريب/i.test(lower)) { patch.camera_move = "slow_zoom_in"; notes.push("كاميرا slow_zoom_in"); }
  else if (/zoom\s*out|زوم للخارج|تبعيد/i.test(lower)) { patch.camera_move = "zoom_out"; notes.push("كاميرا zoom_out"); }
  else if (/pan\s*left|بان يسار/i.test(lower)) { patch.camera_move = "pan_left"; notes.push("كاميرا pan_left"); }
  else if (/push\s*in|بوش/i.test(lower)) { patch.camera_move = "push_in"; notes.push("كاميرا push_in"); }

  // SFX cues
  if (/boom|بوم|انفجار|صدمة/i.test(lower)) { patch.sfx_cues = ["boom", "riser"]; notes.push("إضافة مؤثرات boom/riser"); }
  else if (/whoosh|ووش|صفير/i.test(lower)) { patch.sfx_cues = ["whoosh", "pop"]; notes.push("إضافة مؤثرات whoosh/pop"); }
  else if (/بدون مؤثرات|no sfx|mute sfx/i.test(lower)) { patch.sfx_cues = []; metaUpdates.sfx_intensity = "off"; notes.push("كتم المؤثرات الصوتية"); }

  // Tone / emotion
  if (/excited|حماس|متحمس/i.test(lower)) { patch.emotion = "excited"; notes.push("نبرة حماسية"); }
  else if (/serious|جاد|درامي/i.test(lower)) { patch.emotion = "serious"; notes.push("نبرة جادة"); }
  else if (/calm|هادئ|هادي/i.test(lower)) { patch.emotion = "calm"; notes.push("نبرة هادئة"); }

  // Visual mode
  if (/موشن|motion/i.test(lower)) { patch.visual_mode = "motion_graphic"; notes.push("تحويل إلى motion_graphic"); }
  else if (/شخصية|character/i.test(lower)) { patch.visual_mode = "character_acting"; notes.push("تحويل إلى character_acting"); }

  // Meta BPM / rhythm
  const bpmMatch = text.match(/bpm\s*[:=]?\s*(\d{2,3})/i);
  if (bpmMatch) { metaUpdates.bpm = Number(bpmMatch[1]); notes.push(`ضبط BPM إلى ${bpmMatch[1]}`); }

  const hasScenePatch = Object.keys(patch).length > 1;
  return {
    updated_scenes: hasScenePatch ? [patch] : [],
    meta_updates: metaUpdates,
    reply_ar: notes.length > 0 ? `تم تطبيق التعديل جراحياً: ${notes.join("، ")}.` : "",
  };
}
