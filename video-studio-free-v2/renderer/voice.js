/**
 * Real Arabic Voiceover Generator using Arabic Voice Studio API.
 * v4.1: 3x automatic retry (2s/4s/6s backoff), timeout, WAV validation, full per-scene diagnostics.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DEFAULT_BASE = "https://arabic-voice-studio.pages.dev";
const GAP_SEC = 0.28;
const MAX_TTS_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [2000, 4000, 6000];
const TTS_TIMEOUT_MS = 45000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function probeDurationSec(wavPath) {
  try {
    const raw = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", wavPath],
      { encoding: "utf8" }
    ).trim();
    const d = Number(raw);
    return Number.isFinite(d) && d > 0 ? d : 0;
  } catch { return 0; }
}

function buildProportionalWords(text, startSec, endSec) {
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
    return { word, start: wStart, end: wEnd };
  });
}

function writeSilentWav(outPath, durationSec, sampleRate = 24000) {
  const numSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + numSamples * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36);
  buf.writeUInt32LE(numSamples * 2, 40);
  fs.writeFileSync(outPath, buf);
}

async function callTtsWithRetry({ base, token, text, dialect, character, outWav, sceneLabel }) {
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const minDur = wordCount >= 4 ? 0.55 : 0.2;
  let lastErr;
  for (let attempt = 1; attempt <= MAX_TTS_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
    try {
      const res = await fetch(`${base}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-token": token },
        body: JSON.stringify({
          text: text.slice(0, 4800),
          dialect: dialect || "eg",
          character: character || `${dialect || "eg"}_teach`,
          format: "wav",
          sfx: false,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) throw new Error(`Audio payload too small (${buf.length} bytes)`);
      fs.writeFileSync(outWav, buf);
      const measured = probeDurationSec(outWav);
      if (measured < minDur) throw new Error(`Audio duration too short (${measured.toFixed(2)}s < ${minDur}s for ${wordCount} words)`);
      return measured;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      const reason = err?.name === "AbortError" ? `timeout (${TTS_TIMEOUT_MS}ms)` : (err?.message || String(err));
      console.warn(`[voice] ${sceneLabel} attempt ${attempt}/${MAX_TTS_ATTEMPTS} failed: ${reason}`);
      if (attempt < MAX_TTS_ATTEMPTS) await sleep(RETRY_DELAYS_MS[attempt - 1] || 6000);
    }
  }
  throw new Error(`${sceneLabel} TTS failed after ${MAX_TTS_ATTEMPTS} attempts: ${lastErr?.message || lastErr}`);
}

export async function generatePerSceneVoice(scene, tmpDir, options = {}) {
  const token = process.env.STUDIO_API_TOKEN || "";
  const base = (process.env.STUDIO_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
  const requireVoice = Boolean(options.requireVoice);
  if (!token) {
    if (requireVoice) throw new Error("STUDIO_API_TOKEN غير موجود في GitHub Secrets.");
    return { ok: false, reason: "missing_token", voiceWav: null, words: null, updatedScene: scene };
  }
  fs.mkdirSync(tmpDir, { recursive: true });
  const dialect = scene.meta?.dialect || "eg";
  const archetype = scene.meta?.archetype || "teach";
  const character = `${dialect}_${archetype}`;
  const concatList = []; const updatedScenes = []; const allWords = [];
  let cursor = 0; let voicedCount = 0;
  const gapWav = path.join(tmpDir, "gap.wav");
  writeSilentWav(gapWav, GAP_SEC);

  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];
  console.log(`[voice] Synthesizing ${scenes.length} scenes (dialect=${dialect}, character=${character}, maxRetries=${MAX_TTS_ATTEMPTS})`);
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const spoken = String(s.narration || s.text || s.line || s.headline || "").trim();
    const sceneWav = path.join(tmpDir, `scene_${i + 1}.wav`);
    const sceneLabel = `scene ${i + 1}/${scenes.length}`;
    let dur = Math.max(2.0, (Number(s.end_sec) || 4) - (Number(s.start_sec) || 0));
    if (spoken) {
      dur = await callTtsWithRetry({ base, token, text: spoken, dialect, character, outWav: sceneWav, sceneLabel });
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
    updatedScenes.push({ ...s, start_sec: startSec, end_sec: endSec });
    allWords.push(...buildProportionalWords(spoken, startSec, endSec));
    cursor += dur;
    if (i < scenes.length - 1) { concatList.push(gapWav); cursor += GAP_SEC; }
  }
  const listFile = path.join(tmpDir, "concat.txt");
  fs.writeFileSync(listFile, concatList.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"), "utf8");
  const masterWav = path.join(tmpDir, "voice_master.wav");
  execFileSync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-ar", "24000", "-ac", "1", masterWav], { stdio: "pipe" });
  const totalDur = Number(Math.max(cursor, probeDurationSec(masterWav)).toFixed(2));
  console.log(`[voice] Master voiceover ready: ${totalDur}s across ${voicedCount}/${scenes.length} voiced scenes`);
  return {
    ok: true,
    voiceWav: masterWav,
    words: { words: allWords },
    updatedScene: { ...scene, meta: { ...scene.meta, duration_sec: totalDur }, scenes: updatedScenes },
    durationSec: totalDur,
    voicedCount,
    totalScenes: scenes.length,
  };
}
