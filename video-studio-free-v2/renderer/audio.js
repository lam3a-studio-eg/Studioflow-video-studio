/**
 * Gentle, tasteful ambient pad + subtle low-volume transition whoosh generator.
 * Replaces harsh raw boop/tick-tock tones completely!
 * Pure Node.js, 24kHz mono 16-bit WAV, kept quiet under narration (-22dB to -26dB).
 */
import fs from "node:fs";

const SAMPLE_RATE = 24000;

function writeWavMono16(filePath, samples) {
  const numSamples = samples.length;
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function addSoftWhoosh(samples, startSec) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.32 * SAMPLE_RATE);
  let lp = 0;
  let seed = 9187;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= samples.length) continue;
    seed = (seed * 16807) % 2147483647;
    const white = (seed / 2147483647) * 2 - 1;
    // Simple gentle low-pass smoothing so it sounds airy, never harsh
    lp = lp * 0.88 + white * 0.12;
    const env = Math.sin((Math.PI * i) / len) ** 1.5;
    samples[idx] += lp * env * 0.08;
  }
}

export function synthesizeAudioBed(scene, outWavPath) {
  const durationSec = Math.max(1, Number(scene.meta?.duration_sec || 10));
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);
  const samples = new Float32Array(totalSamples);

  // Warm, cinematic low-volume chord pad (A minor 9th feel) — gentle under speech
  const padFreqs = [110, 164.81, 220, 261.63];
  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, (durationSec - t) / 0.8);
    const swell = 0.78 + 0.22 * Math.sin(2 * Math.PI * 0.18 * t);
    let v = 0;
    for (let f = 0; f < padFreqs.length; f++) {
      v += Math.sin(2 * Math.PI * padFreqs[f] * t + f * 0.7) * (f === 0 ? 0.4 : 0.2);
    }
    samples[i] = v * 0.032 * swell * fadeIn * fadeOut;
  }

  // Subtle transition whoosh on scene cuts only (never raw boop/tick tones!)
  if (scene.audio?.sfx_enabled !== false) {
    (scene.scenes || []).forEach((s, idx) => {
      if (idx > 0) addSoftWhoosh(samples, Number(s.start_sec) || 0);
    });
  }

  writeWavMono16(outWavPath, samples);
  return { outWavPath, sampleRate: SAMPLE_RATE, durationSec };
}
