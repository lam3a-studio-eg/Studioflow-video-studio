/**
 * StudioFlow AI v7.1 — Hardened Arabic Voiceover & Master Director Supervision Engine.
 * Base URL: https://arabic-voice-studio.pages.dev (override via STUDIO_API_BASE)
 * Auth: process.env.STUDIO_API_TOKEN (NEVER hardcoded, NEVER logged!)
 *
 * v7.1 Guarantees:
 *   - Curated ARABIC_VOICE_PERSONAS only (`dialect` + `character`, `msa -> ms`).
 *   - HARD-BANS raw upstream speaker names (Charon, Puck, Orus, Sulafat, etc.) and NEVER sends `voice`.
 *   - Up to 4 retries per persona with exponential backoff + jitter & HTTP 429 `Retry-After` handling.
 *   - Automatic fallback persona switching (`ms_doc` -> `ms_story` -> `ms_news`) on HTTP 400 or repeated 5xx.
 *   - RIFF/WAVE header check + ffprobe duration check + PCM RMS silence rejection.
 *   - Post-synthesis Master Director FFmpeg dynamics chain (highpass + presence EQ + beat gain_db + limiter).
 *   - Exports structured `voice_supervision` summary onto `scene.resolved.json`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import {
  BANNED_RAW_VOICE_NAMES,
  normalizeDialectCode,
  resolveCuratedVoicePersona,
  getFallbackCharacters,
  normalizeSpokenEgyptianTts,
} from "./director.js";

const DEFAULT_BASE = "https://arabic-voice-studio.pages.dev";
const MAX_TTS_ATTEMPTS = 4;
const TTS_TIMEOUT_MS = 45000;
const MIN_WAV_RMS = 0.002;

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
  return new Promise((r) => setTimeout(r, Math.max(0, ms)));
}

function getRetryDelayMs(attempt, retryAfterHeader = null, is429 = false) {
  const baseMs = Number.isFinite(Number(process.env.TTS_RETRY_BASE_MS))
    ? Math.max(10, Number(process.env.TTS_RETRY_BASE_MS))
    : 1200;
  if (retryAfterHeader) {
    const parsed = Number(retryAfterHeader);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(20000, Math.round(parsed * 1000));
    }
  }
  const exp = baseMs * Math.pow(2, Math.max(0, attempt - 1));
  const jitter = Math.round(exp * (Math.random() * 0.25));
  return Math.min(18000, Math.round((is429 ? exp * 1.6 : exp) + jitter));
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

export function isValidWavHeader(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44) return false;
  return buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE";
}

export function computeWavRms(wavPath) {
  try {
    const buf = fs.readFileSync(wavPath);
    if (!isValidWavHeader(buf)) return 0;
    // Locate the `data` chunk safely
    let off = 12;
    let dataStart = -1;
    let dataLen = 0;
    while (off + 8 <= buf.length) {
      const id = buf.toString("ascii", off, off + 4);
      const sz = buf.readUInt32LE(off + 4);
      if (id === "data") {
        dataStart = off + 8;
        dataLen = Math.min(sz, buf.length - dataStart);
        break;
      }
      off += 8 + sz;
    }
    if (dataStart < 0 || dataLen < 2) return 0;
    const samples = Math.floor(dataLen / 2);
    let sumSq = 0;
    for (let i = 0; i < samples; i++) {
      const v = buf.readInt16LE(dataStart + i * 2) / 32768;
      sumSq += v * v;
    }
    return Number(Math.sqrt(sumSq / Math.max(1, samples)).toFixed(5));
  } catch {
    return 0;
  }
}

export function sanitizeCharacterForApi(character, dialect = "ms") {
  const safeDialect = normalizeDialectCode(dialect);
  const raw = String(character || "").toLowerCase().trim();
  if (!raw || BANNED_RAW_VOICE_NAMES.has(raw)) {
    return resolveCuratedVoicePersona(safeDialect, "story").id;
  }
  const parts = raw.split("_");
  if (parts.length >= 2) {
    const d = normalizeDialectCode(parts[0] === "msa" ? "ms" : parts[0]);
    const a = parts.slice(1).join("_");
    if (BANNED_RAW_VOICE_NAMES.has(a)) {
      return resolveCuratedVoicePersona(d, "story").id;
    }
    return resolveCuratedVoicePersona(d, a).id;
  }
  return resolveCuratedVoicePersona(safeDialect, raw).id;
}

function buildProportionalWords(text, startSec, endSec, speaker = "host", speakerName = "") {
  const tokens = String(text || "").trim().split(/\s+/).filter(Boolean);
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

function applyDirectorDynamics(inWav, outWav, { volumeDb = 0, beat = "context" } = {}) {
  const presenceDb = beat === "climax" || beat === "shock_reveal" ? 2.2 : beat === "hook" ? 1.4 : beat === "reflection" || beat === "aftermath" ? -1.0 : 0.4;
  const gainDb = Math.max(-6, Math.min(6, Number(volumeDb) || 0));
  const af = `highpass=f=80,equalizer=f=3200:t=q:w=1.2:g=${presenceDb},volume=${gainDb.toFixed(1)}dB,alimiter=limit=0.95`;
  execFileSync(
    "ffmpeg",
    ["-y", "-i", inWav, "-af", af, "-ar", "24000", "-ac", "1", outWav],
    { stdio: "pipe" }
  );
  return { af, gainDb, presenceDb };
}

export function resolveVoiceProfileForScene(sceneMeta = {}, sceneItem = {}) {
  const idDna = sceneMeta?.identity_dna || null;
  const idVoiceBase = idDna?.voice_baseline || idDna?.director_dna?.voice_direction_baseline || null;
  const idPersonaParts = (idDna?.voice_persona && String(idDna.voice_persona).includes("_"))
    ? String(idDna.voice_persona).toLowerCase().trim().split("_")
    : null;
  const defaultDialect = normalizeDialectCode((idPersonaParts && idPersonaParts[0]) || idDna?.dialect || sceneMeta?.dialect || "eg");
  const defaultArchetype = (idPersonaParts && idPersonaParts.slice(1).join("_")) || idDna?.archetype || sceneMeta?.archetype || "teach";
  const guestArchetype = sceneMeta?.guest_archetype || "story";
  const cast = Array.isArray(sceneMeta?.cast) ? sceneMeta.cast : [];
  const sp = String(sceneItem?.speaker || "host").toLowerCase().trim();
  const vd = sceneItem?.director?.voice_direction || {};

  const emotion = String(vd.emotion || idVoiceBase?.emotion || sceneItem?.emotion || sceneItem?.expression || "neutral").trim();
  const rawSpd = Number.isFinite(Number(vd.speed)) ? Number(vd.speed) : (Number.isFinite(Number(idVoiceBase?.speed || idVoiceBase?.avg_speed)) ? Number(idVoiceBase.speed || idVoiceBase.avg_speed) : NaN);
  const vdSpeed = Number.isFinite(rawSpd) ? Math.max(0.85, Math.min(1.18, rawSpd)) : null;
  const vdEnergy = Number.isFinite(Number(vd.energy ?? vd.expr)) ? Math.max(0.15, Math.min(1.0, Number(vd.energy ?? vd.expr))) : null;
  const rawDb = Number.isFinite(Number(vd.volume_db)) ? Number(vd.volume_db) : (Number.isFinite(Number(idVoiceBase?.target_gain_db)) ? Number(idVoiceBase.target_gain_db) : 0);
  const vdVolumeDb = Math.max(-4.0, Math.min(3.5, rawDb));
  const pauseBeforeMs = Number.isFinite(Number(vd.pause_before_ms)) ? Math.max(0, Math.min(1500, Math.round(Number(vd.pause_before_ms)))) : null;
  const pauseAfterMs = Number.isFinite(Number(vd.pause_after_ms)) ? Math.max(0, Math.min(1500, Math.round(Number(vd.pause_after_ms)))) : null;
  const beat = String(sceneItem?.director?.narrative_beat || "context");

  if (cast.length > 0) {
    const match =
      cast.find((c) => String(c.id || "").toLowerCase() === sp) ||
      cast.find((c) => String(c.role || "").toLowerCase() === sp) ||
      cast[0];
    if (match) {
      const dialect = normalizeDialectCode(match.dialect || defaultDialect);
      const persona = resolveCuratedVoicePersona(dialect, match.voice_archetype || defaultArchetype);
      return {
        speakerId: match.id || sp,
        speakerName: match.name_ar || sp,
        dialect: persona.dialect,
        character: persona.id,
        personaLabelAr: persona.label_ar,
        fallbackCharacters: getFallbackCharacters(persona.id, persona.dialect),
        emotion: emotion !== "neutral" ? emotion : (match.tone || "neutral"),
        speed: vdSpeed,
        energy: vdEnergy,
        volumeDb: vdVolumeDb,
        pauseBeforeMs,
        pauseAfterMs,
        beat,
      };
    }
  }

  const isSecondary =
    sceneMeta?.multi_speaker &&
    (sp === "guest" || sp === "quote" || sp === "expert" || sp === "side_b" || sp === "friend_b" || sp === "narrator2");
  const baseDialect = normalizeDialectCode(vd.dialect || defaultDialect);
  const persona = vd.persona
    ? resolveCuratedVoicePersona(baseDialect, sanitizeCharacterForApi(vd.persona, baseDialect).split("_").slice(1).join("_"))
    : resolveCuratedVoicePersona(baseDialect, isSecondary ? guestArchetype : defaultArchetype);

  return {
    speakerId: sp,
    speakerName: isSecondary ? "الضيف" : (sceneMeta?.narrator_label_ar || "المقدم"),
    dialect: persona.dialect,
    character: persona.id,
    personaLabelAr: persona.label_ar,
    fallbackCharacters: Array.isArray(vd.fallback_characters) && vd.fallback_characters.length > 0
      ? vd.fallback_characters.map((c) => sanitizeCharacterForApi(c, persona.dialect))
      : getFallbackCharacters(persona.id, persona.dialect),
    emotion,
    speed: vdSpeed,
    energy: vdEnergy,
    volumeDb: vdVolumeDb,
    pauseBeforeMs,
    pauseAfterMs,
    beat,
  };
}

async function callTtsWithRetry({ base, token, text, dialect, character, fallbackCharacters = [], emotion, speed, energy, outWav, sceneLabel }) {
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const minDur = wordCount >= 4 ? 0.45 : 0.18;
  const safeDialect = normalizeDialectCode(dialect);
  const candidates = Array.from(new Set([
    sanitizeCharacterForApi(character, safeDialect),
    ...fallbackCharacters.map((c) => sanitizeCharacterForApi(c, safeDialect)),
  ]));

  let totalRetries = 0;
  let lastErr = null;

  for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
    const activeChar = candidates[cIdx];
    const activeDialect = normalizeDialectCode(activeChar.split("_")[0] || safeDialect);
    const isFallback = cIdx > 0;
    if (isFallback) {
      console.warn(`[voice] ${sceneLabel} switching to fallback persona -> ${activeChar}`);
    }

    for (let attempt = 1; attempt <= MAX_TTS_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
      try {
        // Strictly NEVER include `voice` or banned raw speaker names!
        const payload = {
          text: text.slice(0, 4800),
          dialect: activeDialect,
          character: activeChar,
          format: "wav",
          sfx: false,
        };
        if (emotion && emotion !== "neutral") payload.emotion = emotion;
        if (Number.isFinite(speed) && speed !== 1.0) payload.speed = Number(speed.toFixed(2));
        if (Number.isFinite(energy)) payload.expr = Number(energy.toFixed(2));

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

        if (res.status === 429) {
          totalRetries++;
          const ra = res.headers.get("retry-after");
          const waitMs = getRetryDelayMs(attempt, ra, true);
          console.warn(`[voice] ${sceneLabel} persona=${activeChar} attempt=${attempt}/${MAX_TTS_ATTEMPTS} HTTP 429 (cooldown ${waitMs}ms)`);
          lastErr = new Error(`HTTP 429 rate limited`);
          if (attempt < MAX_TTS_ATTEMPTS) await sleep(waitMs);
          continue;
        }

        if (res.status === 400) {
          const errText = await res.text().catch(() => "");
          lastErr = new Error(`HTTP 400: ${errText.slice(0, 160)}`);
          console.warn(`[voice] ${sceneLabel} persona=${activeChar} rejected (HTTP 400) — switching persona`);
          totalRetries++;
          break; // Immediately try fallback persona!
        }

        if (!res.ok) {
          totalRetries++;
          const errText = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}: ${errText.slice(0, 160)}`);
        }

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 1024 || !isValidWavHeader(buf)) {
          totalRetries++;
          throw new Error(`Invalid or truncated WAV payload (${buf.length} bytes)`);
        }

        fs.writeFileSync(outWav, buf);
        const measured = probeDurationSec(outWav);
        if (measured < minDur) {
          totalRetries++;
          throw new Error(`Audio duration too short (${measured.toFixed(2)}s < ${minDur}s)`);
        }

        const rawRms = computeWavRms(outWav);
        if (rawRms < MIN_WAV_RMS) {
          totalRetries++;
          throw new Error(`Audio RMS too low / near-silent (rms=${rawRms})`);
        }

        return { durationSec: measured, rawRms, personaUsed: activeChar, fallbackUsed: isFallback, retries: totalRetries };
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        const reason = err?.name === "AbortError" ? `timeout (${TTS_TIMEOUT_MS}ms)` : (err?.message || String(err));
        console.warn(`[voice] ${sceneLabel} persona=${activeChar} attempt=${attempt}/${MAX_TTS_ATTEMPTS} failed: ${reason}`);
        if (attempt < MAX_TTS_ATTEMPTS) {
          await sleep(getRetryDelayMs(attempt, null, false));
        }
      }
    }
  }

  throw new Error(`${sceneLabel} TTS failed across all personas (${candidates.join(", ")}): ${lastErr?.message || lastErr}`);
}

export async function generatePerSceneVoice(scene, tmpDir, options = {}) {
  const token = process.env.STUDIO_API_TOKEN || "";
  const base = (process.env.STUDIO_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
  const requireVoice = Boolean(options.requireVoice);

  if (!token) {
    if (requireVoice) {
      throw new Error(
        "STUDIO_API_TOKEN غير موجود في GitHub Secrets — أضفه في Settings → Secrets and variables → Actions لتوليد الصوت العربي الحقيقي."
      );
    }
    return { ok: false, reason: "missing_token", voiceWav: null, words: null, updatedScene: scene, voice_supervision: null };
  }

  fs.mkdirSync(tmpDir, { recursive: true });
  const rhythm = String(scene.meta?.rhythm || "balanced").toLowerCase();
  const gapSec = RHYTHM_PAUSE_SEC[rhythm] ?? 0.25;
  const baseSpeed = RHYTHM_SPEED[rhythm] ?? 1.0;

  const concatList = [];
  const updatedScenes = [];
  const allWords = [];
  const supervisionRows = [];
  let cursor = 0;
  let voicedCount = 0;
  let fallbackCount = 0;
  let totalRetries = 0;

  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];
  console.log(`[voice] v7.1 synthesizing ${scenes.length} scenes (rhythm=${rhythm}, maxRetries=${MAX_TTS_ATTEMPTS})`);

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const spoken = String(s.narration || s.text || s.line || s.headline || "").trim();
    const vp = resolveVoiceProfileForScene(scene.meta, s);
    const sceneWav = path.join(tmpDir, `scene_${i + 1}.wav`);
    const rawWav = path.join(tmpDir, `scene_${i + 1}_raw.wav`);
    const sceneLabel = `scene ${i + 1}/${scenes.length} [${vp.speakerId}:${vp.character}]`;
    let dur = Math.max(1.8, (Number(s.end_sec) || 4) - (Number(s.start_sec) || 0));

    if (spoken) {
      const sceneSpeed = Number.isFinite(vp.speed) ? vp.speed : baseSpeed;
      const cacheDir = path.join(path.dirname(tmpDir), "tts_cache");
      const useCache = process.env.DISABLE_TTS_CACHE !== "1";
      let ttsMeta = null;

      if (useCache) fs.mkdirSync(cacheDir, { recursive: true });
      const hashKey = crypto
        .createHash("sha256")
        .update(`v71|${vp.dialect}|${vp.character}|${vp.emotion}|${sceneSpeed}|${vp.energy ?? ""}|${vp.volumeDb}|${spoken}`)
        .digest("hex")
        .slice(0, 20);
      const cachedWav = path.join(cacheDir, `${hashKey}.wav`);

      if (useCache && fs.existsSync(cachedWav) && fs.statSync(cachedWav).size > 1024) {
        const cachedDur = probeDurationSec(cachedWav);
        const cachedRms = computeWavRms(cachedWav);
        if (cachedDur > 0.2 && cachedRms >= MIN_WAV_RMS) {
          fs.copyFileSync(cachedWav, rawWav);
          ttsMeta = { durationSec: cachedDur, rawRms: cachedRms, personaUsed: vp.character, fallbackUsed: false, retries: 0 };
          console.log(`[voice] ${sceneLabel} CACHE HIT -> ${cachedDur.toFixed(2)}s rms=${cachedRms}`);
        }
      }

      if (!ttsMeta) {
        ttsMeta = await callTtsWithRetry({
          base,
          token,
          text: spoken,
          dialect: vp.dialect,
          character: vp.character,
          fallbackCharacters: vp.fallbackCharacters,
          emotion: vp.emotion,
          speed: sceneSpeed,
          energy: vp.energy,
          outWav: rawWav,
          sceneLabel,
        });
        if (useCache) fs.copyFileSync(rawWav, cachedWav);
      }

      // Master Director post-synthesis dynamics (EQ + gain_db + limiter)
      const dyn = applyDirectorDynamics(rawWav, sceneWav, { volumeDb: vp.volumeDb, beat: vp.beat });
      const finalRms = computeWavRms(sceneWav);
      dur = ttsMeta.durationSec;
      voicedCount++;
      if (ttsMeta.fallbackUsed) fallbackCount++;
      totalRetries += ttsMeta.retries;

      supervisionRows.push({
        scene: i + 1,
        speaker: vp.speakerId,
        beat: vp.beat,
        persona: ttsMeta.personaUsed,
        raw_rms: ttsMeta.rawRms,
        final_rms: finalRms,
        target_gain_db: dyn.gainDb,
        duration_sec: Number(dur.toFixed(2)),
        retries: ttsMeta.retries,
        fallback_used: ttsMeta.fallbackUsed,
        qa_pass: finalRms >= MIN_WAV_RMS && dur > 0.2,
      });

      console.log(
        `[voice] ${sceneLabel} OK persona=${ttsMeta.personaUsed} beat=${vp.beat} ${vp.emotion}@${sceneSpeed}x gain=${dyn.gainDb}dB rms=${ttsMeta.rawRms}->${finalRms} dur=${dur.toFixed(2)}s retries=${ttsMeta.retries} fallback=${ttsMeta.fallbackUsed}`
      );

      if (vp.pauseBeforeMs && vp.pauseBeforeMs > 0) {
        const pb = path.join(tmpDir, `pb_${i + 1}.wav`);
        writeSilentWav(pb, vp.pauseBeforeMs / 1000);
        concatList.push(pb);
        cursor += vp.pauseBeforeMs / 1000;
      }
      concatList.push(sceneWav);
    } else {
      console.warn(`[voice] ${sceneLabel} empty narration — inserting ${dur.toFixed(2)}s silence`);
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
      const afterSec = vp.pauseAfterMs !== null ? vp.pauseAfterMs / 1000 : gapSec;
      if (afterSec > 0.01) {
        const pa = path.join(tmpDir, `pa_${i + 1}.wav`);
        writeSilentWav(pa, afterSec);
        concatList.push(pa);
        cursor += afterSec;
      }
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
  const voice_supervision = {
    version: "7.1.0",
    ok: supervisionRows.every((r) => r.qa_pass),
    voiced_scenes: voicedCount,
    total_scenes: scenes.length,
    total_retries: totalRetries,
    fallback_count: fallbackCount,
    scenes: supervisionRows,
  };

  console.log(`[voice] Master voiceover ready: ${totalDur}s | voiced=${voicedCount}/${scenes.length} | retries=${totalRetries} | fallbacks=${fallbackCount}`);

  const updatedScene = {
    ...scene,
    meta: { ...scene.meta, duration_sec: totalDur },
    voice_supervision,
    scenes: updatedScenes,
  };

  return {
    ok: true,
    mode: "per_speaker_tts_v7.1",
    voiceWav: masterWav,
    words: { words: allWords },
    updatedScene,
    voice_supervision,
    durationSec: totalDur,
    voicedCount,
    totalScenes: scenes.length,
  };
}
