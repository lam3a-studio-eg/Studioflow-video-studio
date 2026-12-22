/**
 * Code-synthesized comedic/cinematic SFX & BPM background groove WAV generator.
 * Pure Node.js (zero external samples needed, 100% copyright-free).
 */
import fs from "node:fs";

const SAMPLE_RATE = 24000;

function writeWavMono16(filePath, samples) {
  const numSamples = samples.length;
  const byteRate = SAMPLE_RATE * 2;
  const buf = Buffer.alloc(44 + numSamples * 2);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(2, 32); // Block align
  buf.writeUInt16LE(16, 34); // Bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function addSfx(buf, type, startSec) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const add = (idx, val) => {
    if (idx >= 0 && idx < buf.length) buf[idx] += val;
  };

  if (type === "vine_boom") {
    const len = Math.floor(0.55 * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const freq = 110 * Math.exp(-t * 4.2) + 38;
      const env = Math.exp(-t * 5.0);
      add(start + i, Math.sin(2 * Math.PI * freq * t) * env * 0.45);
    }
  } else if (type === "boing") {
    const len = Math.floor(0.4 * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const freq = 220 + 180 * Math.sin(2 * Math.PI * 12 * t) * Math.exp(-t * 3);
      const env = Math.exp(-t * 5.5);
      add(start + i, Math.sin(2 * Math.PI * freq * t) * env * 0.25);
    }
  } else if (type === "whoosh") {
    const len = Math.floor(0.28 * SAMPLE_RATE);
    let seed = 1337;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const noise = (seed / 2147483647) * 2 - 1;
      const t = i / len;
      const env = Math.sin(Math.PI * t);
      add(start + i, noise * env * 0.14);
    }
  } else if (type === "sparkle" || type === "pop") {
    const notes = type === "sparkle" ? [880, 1174, 1568] : [620];
    notes.forEach((f, ni) => {
      const offset = start + Math.floor(ni * 0.06 * SAMPLE_RATE);
      const len = Math.floor(0.14 * SAMPLE_RATE);
      for (let i = 0; i < len; i++) {
        const t = i / SAMPLE_RATE;
        add(offset + i, Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 18) * 0.18);
      }
    });
  } else if (type === "sad_trombone") {
    const freqs = [293.66, 277.18, 261.63, 246.94];
    freqs.forEach((f, ni) => {
      const offset = start + Math.floor(ni * 0.26 * SAMPLE_RATE);
      const len = Math.floor((ni === 3 ? 0.5 : 0.24) * SAMPLE_RATE);
      for (let i = 0; i < len; i++) {
        const t = i / SAMPLE_RATE;
        const vib = ni === 3 ? 1 + 0.02 * Math.sin(2 * Math.PI * 6 * t) : 1;
        add(offset + i, (Math.sin(2 * Math.PI * f * vib * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * Math.exp(-t * 2.5) * 0.18);
      }
    });
  }
}

export function synthesizeAudioBed(scene, outWavPath) {
  const durationSec = Number(scene.meta?.duration_sec || 10);
  const bpm = Number(scene.audio?.bpm || 112);
  const beatSec = 60 / bpm;
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);
  const samples = new Float32Array(totalSamples);

  // Subtle low-level rhythmic backing groove kept quiet under voiceover
  const scale = [110, 130.81, 146.83, 164.81, 196.0];
  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const beatIdx = Math.floor(t / beatSec);
    const beatPhase = (t % beatSec) / beatSec;
    const kickEnv = beatIdx % 2 === 0 ? Math.exp(-beatPhase * 14) : 0;
    const bassFreq = scale[beatIdx % scale.length];
    const kick = Math.sin(2 * Math.PI * (65 + 45 * kickEnv) * t) * kickEnv * 0.12;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * Math.exp(-beatPhase * 5) * 0.05;
    samples[i] = kick + bass;
  }

  // Trigger scene SFX cues
  if (scene.audio?.sfx_enabled !== false) {
    for (const s of scene.scenes || []) {
      if (s.sfx && s.sfx !== "none") {
        addSfx(samples, s.sfx, Number(s.start_sec) || 0);
      }
    }
  }

  writeWavMono16(outWavPath, samples);
  return { outWavPath, sampleRate: SAMPLE_RATE, durationSec, bpm };
}
