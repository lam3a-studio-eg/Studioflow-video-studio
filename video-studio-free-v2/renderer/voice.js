/**
 * StudioFlow AI v5.1 — Real Arabic Voiceover Generator (Single-Voice & Multi-Speaker Podcast).
 * Base URL: https://arabic-voice-studio.pages.dev (override via STUDIO_API_BASE)
 * Auth: process.env.STUDIO_API_TOKEN (NEVER hardcoded!)
 *
 * Features:
 *   - Supports Arabic Voice Studio POST /api/podcast (2–5 speakers, 1–24 turns, dry voice: bed="none", sfx=false)
 *     when USE_PODCAST_ENDPOINT=1 and scenes <= 24, with automatic fallback to per-speaker POST /api/tts!
 *   - Per-speaker synthesis resolves each character's dialect + voice_archetype + emotion/tone from scene.meta.cast
 *   - Natural conversational pauses (0.16s fast / 0.22s dynamic / 0.25s balanced / 0.34s slow)
 *   - 3x automatic retry with backoff (2s, 4s, 6s) and 45s timeout
 *   - SHA-256 per-line/per-speaker WAV cache (dialect|character|emotion|text)
 *   - Locks speaker + speaker_name + emotion metadata into words.json & scene.json for active-speaker glow & captions
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";

const DEFAULT_BASE = "https://arabic-voice-studio.pages.dev";
const MAX_TTS_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [2000, 4000, 6000];
const TTS_TIMEOUT_MS = 45000;

const RHYTHM_PAUSE_SEC = {
  fast: 0.16,
  dynamic: 0.22,
  balanced: 0.25,
  slow: 0.34,
};

const RHYTHM_SPEED = {
  fast: 1.12,
  dynamic: 1.04,
  balanced: 1.0,
  slow: 0.92,
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function probeDurationSec(wavPath) {
  try {
    const raw = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", wavPath],
      { encoding: "utf8" }
    ).trim();
    const d = Number(raw);
    return Number.isFinite(d) && d > 0 ? d : 0;
  } catch {
    return 0;
  }
}

function buildProportionalWords(text, startSec, endSec, speaker = "host", speakerName = "") {
  const tokens = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];
  const totalDur = Math.max(0.4, endSec - startSec);
  const weights = tokens.map((w) => Math.max(2, w.length));
  const sumW = weights.reduce((a, b) => a + b, 0);
  let cursor = startSec;
  return tokens.map((word, idx) => {
    const share = (weights[idx] / sumW) * totalDur;
    const wStart = Number(cursor.toFixed(3));
    const wEnd = Number((cursor + share).toFixed(3));
    cursor += share;
    return { word, start: wStart, end: wEnd, speaker, ...(speakerName ? { speaker_name: speakerName } : {}) };
  });
}

function writeSilentWav(outPath, durationSec, sampleRate = 24000) {
  const numSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(numSamples * 2, 40);
  fs.writeFileSync(outPath, buf);
}

export function resolveVoiceProfileForScene(sceneMeta = {}, sceneItem = {}) {
  const defaultDialect = sceneMeta?.dialect || "eg";
  const defaultArchetype = sceneMeta?.archetype || "teach";
  const guestArchetype = sceneMeta?.guest_archetype || "story";
  const cast = Array.isArray(sceneMeta?.cast) ? sceneMeta.cast : [];
  const sp = String(sceneItem?.speaker || "host").toLowerCase().trim();
  const emotion = String(sceneItem?.emotion || sceneItem?.expression || "neutral").trim();

  if (cast.length > 0) {
    const match =
      cast.find((c) => String(c.id || "").toLowerCase() === sp) ||
      cast.find((c) => String(c.role || "").toLowerCase() === sp) ||
      cast[0];
    if (match) {
      const dialect = match.dialect || defaultDialect;
      const arch = match.voice_archetype || defaultArchetype;
      return {
        speakerId: match.id || sp,
        speakerName: match.name_ar || sp,
        dialect,
        character: `${dialect}_${arch}`,
        emotion: emotion !== "neutral" ? emotion : (match.tone || "neutral"),
      };
    }
  }

  const isSecondary =
    sceneMeta?.multi_speaker &&
    (sp === "guest" || sp === "quote" || sp === "expert" || sp === "side_b" || sp === "friend_b" || sp === "narrator2");
  const arch = isSecondary ? guestArchetype : defaultArchetype;
  return {
    speakerId: sp,
    speakerName: isSecondary ? "الضيف" : "المقدم",
    dialect: defaultDialect,
    character: `${defaultDialect}_${arch}`,
    emotion,
  };
}

async function callTtsWithRetry({ base, token, text, dialect, character, emotion, speed, outWav, sceneLabel }) {
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const minDur = wordCount >= 4 ? 0.5 : 0.2;
  let lastErr;

  for (let attempt = 1; attempt <= MAX_TTS_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
    try {
      const payload = {
        text: text.slice(0, 4800),
        dialect: (dialect === "msa" ? "ms" : (dialect || "eg")),
        character: character || `${(dialect === "msa" ? "ms" : (dialect || "eg"))}_teach`,
        voice: character || `${(dialect === "msa" ? "ms" : (dialect || "eg"))}_teach`,
        format: "wav",
        sfx: false,
      };
      if (emotion && emotion !== "neutral") payload.emotion = emotion;
      if (Number.isFinite(speed) && speed !== 1.0) payload.speed = Number(speed.toFixed(2));

      const res = await fetch(`${base}/api/tts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-token": token,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) {
        throw new Error(`Audio payload too small (${buf.length} bytes)`);
      }
      fs.writeFileSync(outWav, buf);
      const measured = probeDurationSec(outWav);
      if (measured < minDur) {
        throw new Error(`Audio duration too short (${measured.toFixed(2)}s < ${minDur}s for ${wordCount} words)`);
      }
      return measured;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      const reason = err?.name === "AbortError" ? `timeout (${TTS_TIMEOUT_MS}ms)` : (err?.message || String(err));
      console.warn(`[voice] ${sceneLabel} attempt ${attempt}/${MAX_TTS_ATTEMPTS} failed: ${reason}`);
      if (attempt < MAX_TTS_ATTEMPTS) {
        await sleep(RETRY_DELAYS_MS[attempt - 1] || 6000);
      }
    }
  }
  throw new Error(`${sceneLabel} TTS failed after ${MAX_TTS_ATTEMPTS} attempts: ${lastErr?.message || lastErr}`);
}

async function tryPodcastEndpoint({ base, token, scene, tmpDir, gapMs }) {
  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];
  if (scenes.length < 2 || scenes.length > 24) return null;

  const speakerMap = new Map();
  const turns = [];
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const spoken = String(s.narration || s.text || s.line || s.headline || "").trim();
    if (!spoken) return null;
    const vp = resolveVoiceProfileForScene(scene.meta, s);
    if (!speakerMap.has(vp.speakerId)) {
      speakerMap.set(vp.speakerId, {
        id: vp.speakerId,
        name: vp.speakerName,
        dialect: vp.dialect,
        character: vp.character,
      });
    }
    turns.push({ speaker: vp.speakerId, text: spoken, emotion: vp.emotion });
  }
  if (speakerMap.size < 2 || speakerMap.size > 5) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(TTS_TIMEOUT_MS, 90000));
  try {
    const res = await fetch(`${base}/api/podcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-token": token,
      },
      body: JSON.stringify({
        speakers: Array.from(speakerMap.values()),
        turns,
        bed: "none",
        sfx: false,
        stingers: false,
        gap_ms: gapMs,
        format: "json",
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const audioB64 = data?.audio_base64 || data?.wav_base64 || data?.audio;
    if (!audioB64 || !Array.isArray(data?.turns) || data.turns.length !== scenes.length) return null;

    const masterWav = path.join(tmpDir, "voice_master.wav");
    fs.writeFileSync(masterWav, Buffer.from(audioB64, "base64"));
    const totalDur = Number(probeDurationSec(masterWav).toFixed(2));
    if (totalDur <= 0.5) return null;

    const updatedScenes = [];
    const allWords = [];
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const t = data.turns[i];
      const vp = resolveVoiceProfileForScene(scene.meta, s);
      const startSec = Number(((t.start_ms || 0) / 1000).toFixed(3));
      const endSec = Number(((t.end_ms || (startSec + 2) * 1000) / 1000).toFixed(3));
      const spoken = String(s.narration || s.text || s.line || s.headline || "").trim();
      updatedScenes.push({ ...s, speaker: vp.speakerId, speaker_name: vp.speakerName, start_sec: startSec, end_sec: endSec });
      allWords.push(...buildProportionalWords(spoken, startSec, endSec, vp.speakerId, vp.speakerName));
    }

    console.log(`[voice] Podcast endpoint OK: ${totalDur}s across ${speakerMap.size} speakers / ${scenes.length} turns`);
    return {
      ok: true,
      mode: "podcast_endpoint",
      voiceWav: masterWav,
      words: { words: allWords },
      updatedScene: { ...scene, meta: { ...scene.meta, duration_sec: totalDur }, scenes: updatedScenes },
      durationSec: totalDur,
      voicedCount: scenes.length,
      totalScenes: scenes.length,
    };
  } catch (err) {
    clearTimeout(timer);
    console.warn(`[voice] /api/podcast unavailable, falling back to per-speaker /api/tts: ${err?.message || err}`);
    return null;
  }
}

export async function generatePerSceneVoice(scene, tmpDir, options = {}) {
  const token = process.env.STUDIO_API_TOKEN || "";
  const base = (process.env.STUDIO_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
  const requireVoice = Boolean(options.requireVoice);

  if (!token) {
    if (requireVoice) {
      throw new Error(
        "STUDIO_API_TOKEN غير موجود في GitHub Secrets — لازم تضيفه في Settings → Secrets and variables → Actions عشان توليد الصوت العربي الحقيقي يشتغل."
      );
    }
    return { ok: false, reason: "missing_token", voiceWav: null, words: null, updatedScene: scene };
  }

  fs.mkdirSync(tmpDir, { recursive: true });
  const rhythm = String(scene.meta?.rhythm || "balanced").toLowerCase();
  const gapSec = RHYTHM_PAUSE_SEC[rhythm] ?? 0.25;
  const speed = RHYTHM_SPEED[rhythm] ?? 1.0;

  // Optional direct /api/podcast path for short multi-speaker episodes (2–24 turns)
  if (scene.meta?.multi_speaker && process.env.USE_PODCAST_ENDPOINT === "1") {
    const podRes = await tryPodcastEndpoint({ base, token, scene, tmpDir, gapMs: Math.round(gapSec * 1000) });
    if (podRes) return podRes;
  }

  const concatList = [];
  const updatedScenes = [];
  const allWords = [];
  let cursor = 0;
  let voicedCount = 0;

  const gapWav = path.join(tmpDir, "gap.wav");
  writeSilentWav(gapWav, gapSec);

  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];
  console.log(`[voice] Synthesizing ${scenes.length} scenes (multi=${Boolean(scene.meta?.multi_speaker)}, rhythm=${rhythm}, gap=${gapSec}s, maxRetries=${MAX_TTS_ATTEMPTS})`);

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const spoken = String(s.narration || s.text || s.line || s.headline || "").trim();
    const vp = resolveVoiceProfileForScene(scene.meta, s);
    const sceneWav = path.join(tmpDir, `scene_${i + 1}.wav`);
    const sceneLabel = `scene ${i + 1}/${scenes.length} [${vp.speakerId}:${vp.character}]`;
    let dur = Math.max(1.8, (Number(s.end_sec) || 4) - (Number(s.start_sec) || 0));

    if (spoken) {
      const cacheDir = path.join(path.dirname(tmpDir), "tts_cache");
      fs.mkdirSync(cacheDir, { recursive: true });
      const hashKey = crypto
        .createHash("sha256")
        .update(`${vp.dialect}|${vp.character}|${vp.emotion}|${speed}|${spoken}`)
        .digest("hex")
        .slice(0, 20);
      const cachedWav = path.join(cacheDir, `${hashKey}.wav`);
      let measured = 0;
      if (fs.existsSync(cachedWav) && fs.statSync(cachedWav).size > 1024) {
        measured = probeDurationSec(cachedWav);
      }
      if (measured > 0.2) {
        fs.copyFileSync(cachedWav, sceneWav);
        console.log(`[voice] ${sceneLabel} CACHE HIT -> ${measured.toFixed(2)}s`);
      } else {
        measured = await callTtsWithRetry({
          base,
          token,
          text: spoken,
          dialect: vp.dialect,
          character: vp.character,
          emotion: vp.emotion,
          speed,
          outWav: sceneWav,
          sceneLabel,
        });
        fs.copyFileSync(sceneWav, cachedWav);
      }
      dur = measured;
      voicedCount++;
      console.log(`[voice] ${sceneLabel} OK -> ${dur.toFixed(2)}s (${spoken.slice(0, 42)})`);
      concatList.push(sceneWav);
    } else {
      console.warn(`[voice] ${sceneLabel} has empty narration — inserting ${dur.toFixed(2)}s silence`);
      writeSilentWav(sceneWav, dur);
      concatList.push(sceneWav);
    }

    const startSec = Number(cursor.toFixed(3));
    const endSec = Number((cursor + dur).toFixed(3));
    updatedScenes.push({
      ...s,
      speaker: vp.speakerId,
      speaker_name: vp.speakerName,
      emotion: vp.emotion,
      start_sec: startSec,
      end_sec: endSec,
    });
    allWords.push(...buildProportionalWords(spoken, startSec, endSec, vp.speakerId, vp.speakerName));

    cursor += dur;
    if (i < scenes.length - 1) {
      concatList.push(gapWav);
      cursor += gapSec;
    }
  }

  const listFile = path.join(tmpDir, "concat.txt");
  fs.writeFileSync(
    listFile,
    concatList.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"),
    "utf8"
  );
  const masterWav = path.join(tmpDir, "voice_master.wav");
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-ar", "24000", "-ac", "1", masterWav],
    { stdio: "pipe" }
  );

  const totalDur = Number(Math.max(cursor, probeDurationSec(masterWav)).toFixed(2));
  console.log(`[voice] Master voiceover ready: ${totalDur}s across ${voicedCount}/${scenes.length} voiced scenes`);

  const updatedScene = {
    ...scene,
    meta: { ...scene.meta, duration_sec: totalDur },
    scenes: updatedScenes,
  };

  return {
    ok: true,
    mode: "per_speaker_tts",
    voiceWav: masterWav,
    words: { words: allWords },
    updatedScene,
    durationSec: totalDur,
    voicedCount,
    totalScenes: scenes.length,
  };
}
