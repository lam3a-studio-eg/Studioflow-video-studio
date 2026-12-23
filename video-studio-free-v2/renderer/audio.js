/**
 * StudioFlow AI v7.0 — Dynamic Music Score & 12-SFX PCM Synthesizer.
 * Executes Master Director cues per scene:
 *   - Per-scene music_cue envelope: swell, drop_silence, tension_build, soft_bed, climax_peak, fade_out
 *   - Per-scene sfx_cues (all 12 types): boom, explosion, distant_artillery, whoosh, riser,
 *     heartbeat, typewriter, camera_shutter, paper_tear, glitch, pop, silence_hit
 * Returns RMS telemetry per scene so automated verification can prove real audio dynamics.
 */
import fs from "node:fs";

const SAMPLE_RATE = 24000;

const PROGRESSIONS = {
  documentary_drone: [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [98, 146.83, 196, 246.94], [82.41, 123.47, 164.81, 196]],
  lofi_warm: [[130.81, 164.81, 196, 246.94], [110, 130.81, 164.81, 196], [146.83, 174.61, 220, 261.63], [98, 146.83, 196, 220]],
  tech_pulse: [[146.83, 220, 293.66, 329.63], [116.54, 174.61, 233.08, 293.66], [130.81, 196, 261.63, 329.63], [110, 164.81, 220, 261.63]],
  upbeat_funk: [[164.81, 196, 246.94, 293.66], [146.83, 185, 220, 261.63], [130.81, 164.81, 196, 246.94], [123.47, 164.81, 196, 246.94]],
  dramatic_tension: [[98, 116.54, 146.83, 196], [92.5, 116.54, 146.83, 185], [87.31, 116.54, 146.83, 174.61], [82.41, 123.47, 155.56, 196]],
  chiptune_8bit: [[261.63, 329.63, 392, 523.25], [220, 261.63, 329.63, 440], [174.61, 220, 261.63, 349.23], [196, 246.94, 293.66, 392]],
  ambient_minimal: [[130.81, 196, 261.63, 329.63], [110, 164.81, 220, 261.63], [146.83, 220, 293.66, 329.63], [123.47, 196, 246.94, 293.66]],
};

function createRng(seedInit = 9187) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
}

function writeWavStereo16(p, L, R) {
  const n = L.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write("WAVE", 8);
  b.write("fmt ", 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SAMPLE_RATE, 24);
  b.writeUInt32LE(SAMPLE_RATE * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(p, b);
}

function resolveMood(scene) {
  const m = String(scene.audio?.music_mood || scene.director_plan?.style_skill?.music_mood || "").toLowerCase();
  if (m === "none") return "none";
  if (PROGRESSIONS[m]) return m;
  const st = String(scene.meta?.style || "").toLowerCase();
  if (st.includes("8bit")) return "chiptune_8bit";
  if (st.includes("comedy")) return "upbeat_funk";
  if (st.includes("debate")) return "dramatic_tension";
  if (st.includes("kinetic") || st.includes("keynote") || st.includes("glass") || st.includes("data") || st.includes("ascii")) return "tech_pulse";
  if (st.includes("whiteboard") || st.includes("chat") || st.includes("podcast") || st.includes("stick")) return "lofi_warm";
  return "documentary_drone";
}

function computeMusicEnvelope(t, scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0) return 0.24;
  let active = scenes[0];
  for (let i = 0; i < scenes.length; i++) {
    const st = Number(scenes[i].start_sec) || 0;
    if (t >= st) active = scenes[i];
    else break;
  }
  const cue = active.director?.music_cue || {};
  const curve = String(cue.curve || "soft_bed");
  const baseGain = Number.isFinite(Number(cue.music_gain)) ? Number(cue.music_gain) : 0.22;
  const sStart = Number(active.start_sec) || 0;
  const sEnd = Math.max(sStart + 0.5, Number(active.end_sec) || sStart + 4);
  const p = Math.max(0, Math.min(1, (t - sStart) / (sEnd - sStart)));

  switch (curve) {
    case "swell":
      return baseGain * (0.45 + 0.75 * Math.sin(p * Math.PI * 0.75));
    case "tension_build":
      return baseGain * (0.55 + 0.85 * p * p);
    case "climax_peak":
      return baseGain * (1.0 + 0.45 * Math.sin(p * Math.PI));
    case "drop_silence":
      return baseGain * (p < 0.15 ? 0.35 * (1 - p / 0.15) : 0.14);
    case "fade_out":
      return baseGain * Math.max(0.05, 1 - p * 0.88);
    case "soft_bed":
    default:
      return baseGain * 0.78;
  }
}

/* ==================== 12 SYNTHESIZED SFX ==================== */
function addBoom(L, R, st, g = 0.28) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(0.95 * SAMPLE_RATE);
  const rand = createRng(4111);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const t = i / SAMPLE_RATE;
    const f = 32 + 88 * Math.exp(-t * 9.5);
    const sub = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 3.8);
    lp = lp * 0.92 + rand() * 0.08;
    const punch = lp * Math.exp(-t * 14) * 0.55;
    const v = (sub + punch) * g;
    L[k] += v;
    R[k] += v;
  }
}

function addExplosion(L, R, st, g = 0.32) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(1.7 * SAMPLE_RATE);
  const rand = createRng(7723);
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const t = i / SAMPLE_RATE;
    const n = rand();
    lp1 = lp1 * 0.88 + n * 0.12;
    lp2 = lp2 * 0.96 + n * 0.04;
    const sub = Math.sin(2 * Math.PI * (28 + 95 * Math.exp(-t * 7)) * t) * Math.exp(-t * 2.8);
    const roar = (lp1 * Math.exp(-t * 2.6) * 0.8 + lp2 * Math.exp(-t * 1.4) * 1.1);
    const vL = (sub * 0.8 + roar * 0.9) * g;
    const vR = (sub * 0.8 + roar * 0.82) * g;
    L[k] += vL;
    R[k] += vR;
  }
}

function addDistantArtillery(L, R, st, g = 0.2) {
  const rand = createRng(3301);
  [0, 0.42, 0.95].forEach((off, idx) => {
    const s = Math.floor((st + off) * SAMPLE_RATE);
    const len = Math.floor(0.85 * SAMPLE_RATE);
    let lp = 0;
    const scale = idx === 1 ? 0.65 : 1.0;
    for (let i = 0; i < len; i++) {
      const k = s + i;
      if (k < 0 || k >= L.length) continue;
      const t = i / SAMPLE_RATE;
      lp = lp * 0.955 + rand() * 0.045;
      const thump = Math.sin(2 * Math.PI * (42 + 40 * Math.exp(-t * 8)) * t) * Math.exp(-t * 4.2);
      const v = (thump * 0.65 + lp * Math.exp(-t * 2.5) * 1.1) * g * scale;
      L[k] += v * (idx % 2 === 0 ? 1.0 : 0.72);
      R[k] += v * (idx % 2 === 0 ? 0.72 : 1.0);
    }
  });
}

function addWhoosh(L, R, st, g = 0.16) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(0.32 * SAMPLE_RATE);
  const rand = createRng(9187);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    lp = lp * 0.84 + rand() * 0.16;
    const e = Math.sin((Math.PI * i) / len) ** 1.35;
    const pan = i / len;
    L[k] += lp * e * g * (1 - pan * 0.45);
    R[k] += lp * e * g * (0.55 + pan * 0.45);
  }
}

function addRiser(L, R, st, g = 0.22) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(1.15 * SAMPLE_RATE);
  const rand = createRng(5521);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const p = i / len;
    const t = i / SAMPLE_RATE;
    const freq = 95 + 620 * p * p;
    lp = lp * 0.8 + rand() * 0.2;
    const env = Math.pow(p, 1.8) * (1 - Math.max(0, (p - 0.94) / 0.06));
    const v = (Math.sin(2 * Math.PI * freq * t) * 0.42 + lp * 0.58) * env * g;
    L[k] += v;
    R[k] += v * 0.98;
  }
}

function addHeartbeat(L, R, st, g = 0.22) {
  [0, 0.22, 0.88, 1.1].forEach((off, idx) => {
    const s = Math.floor((st + off) * SAMPLE_RATE);
    const len = Math.floor(0.18 * SAMPLE_RATE);
    const freq = idx % 2 === 0 ? 54 : 46;
    const scale = idx % 2 === 0 ? 1.0 : 0.72;
    for (let i = 0; i < len; i++) {
      const k = s + i;
      if (k < 0 || k >= L.length) continue;
      const t = i / SAMPLE_RATE;
      const v = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 20) * Math.min(1, i / 80) * g * scale;
      L[k] += v;
      R[k] += v;
    }
  });
}

function addTypewriter(L, R, st, g = 0.14) {
  const rand = createRng(1291);
  for (let c = 0; c < 6; c++) {
    const s = Math.floor((st + c * 0.095 + (c % 2) * 0.015) * SAMPLE_RATE);
    const len = Math.floor(0.032 * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const k = s + i;
      if (k < 0 || k >= L.length) continue;
      const t = i / SAMPLE_RATE;
      const v = (rand() * 0.75 + Math.sin(2 * Math.PI * 1900 * t) * 0.25) * Math.exp(-t * 95) * g;
      L[k] += v;
      R[k] += v;
    }
  }
}

function addCameraShutter(L, R, st, g = 0.16) {
  const rand = createRng(6241);
  [0, 0.075].forEach((off, idx) => {
    const s = Math.floor((st + off) * SAMPLE_RATE);
    const len = Math.floor(0.045 * SAMPLE_RATE);
    const tone = idx === 0 ? 1600 : 1150;
    for (let i = 0; i < len; i++) {
      const k = s + i;
      if (k < 0 || k >= L.length) continue;
      const t = i / SAMPLE_RATE;
      const v = (rand() * 0.65 + Math.sin(2 * Math.PI * tone * t) * 0.35) * Math.exp(-t * 80) * g;
      L[k] += v;
      R[k] += v;
    }
  });
}

function addPaperTear(L, R, st, g = 0.18) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(0.28 * SAMPLE_RATE);
  const rand = createRng(8837);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const n = rand();
    const hp = n - prev * 0.7;
    prev = n;
    const env = Math.sin((Math.PI * i) / len) * (0.7 + 0.3 * Math.sin(i * 0.04));
    const v = hp * env * g * 0.65;
    L[k] += v;
    R[k] += v * 0.9;
  }
}

function addGlitch(L, R, st, g = 0.14) {
  const rand = createRng(2099);
  for (let b = 0; b < 4; b++) {
    const s = Math.floor((st + b * 0.055) * SAMPLE_RATE);
    const len = Math.floor(0.036 * SAMPLE_RATE);
    const freq = 380 + b * 240;
    for (let i = 0; i < len; i++) {
      const k = s + i;
      if (k < 0 || k >= L.length) continue;
      const sq = Math.sin(2 * Math.PI * freq * (i / SAMPLE_RATE)) >= 0 ? 1 : -1;
      const v = (sq * 0.55 + rand() * 0.45) * g * 0.6;
      L[k] += v * (b % 2 === 0 ? 1 : 0.4);
      R[k] += v * (b % 2 === 0 ? 0.4 : 1);
    }
  }
}

function addPop(L, R, st, f = 660, g = 0.14) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(0.16 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const t = i / SAMPLE_RATE;
    const e = Math.exp(-t * 24) * Math.min(1, i / 120);
    const v = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 1.5 * t)) * e * g;
    L[k] += v;
    R[k] += v;
  }
}

function applySilenceHit(L, R, st, dur = 0.24) {
  const s = Math.floor(st * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const k = s + i;
    if (k < 0 || k >= L.length) continue;
    const att = 0.08 + 0.92 * Math.pow(Math.max(0, (i / len) - 0.65) / 0.35, 2);
    L[k] *= att;
    R[k] *= att;
  }
}

function dispatchSfx(L, R, cue, baseStart, intensityScale = 1.0) {
  const type = String(cue?.type || "whoosh").toLowerCase();
  const at = Math.max(0, baseStart + (Number(cue?.at_offset_sec) || 0));
  const g = Math.min(0.48, (Number(cue?.gain) || 0.18) * intensityScale);
  switch (type) {
    case "boom": return addBoom(L, R, at, g);
    case "explosion": return addExplosion(L, R, at, g);
    case "distant_artillery": return addDistantArtillery(L, R, at, g);
    case "whoosh": return addWhoosh(L, R, at, g);
    case "riser": return addRiser(L, R, at, g);
    case "heartbeat": return addHeartbeat(L, R, at, g);
    case "typewriter": return addTypewriter(L, R, at, g);
    case "camera_shutter": return addCameraShutter(L, R, at, g);
    case "paper_tear": return addPaperTear(L, R, at, g);
    case "glitch": return addGlitch(L, R, at, g);
    case "pop": return addPop(L, R, at, 680, g);
    case "silence_hit": return applySilenceHit(L, R, at, 0.28);
    default: return addWhoosh(L, R, at, g * 0.8);
  }
}

function computeSceneRms(L, R, scenes) {
  return (scenes || []).map((s, idx) => {
    const a = Math.max(0, Math.floor((Number(s.start_sec) || 0) * SAMPLE_RATE));
    const b = Math.min(L.length, Math.floor((Number(s.end_sec) || (Number(s.start_sec) || 0) + 1) * SAMPLE_RATE));
    if (b <= a) return { scene: idx + 1, beat: s.director?.narrative_beat || "context", curve: s.director?.music_cue?.curve || "soft_bed", rms: 0 };
    let sum = 0;
    for (let i = a; i < b; i++) {
      const m = 0.5 * (L[i] + R[i]);
      sum += m * m;
    }
    return {
      scene: idx + 1,
      beat: s.director?.narrative_beat || "context",
      curve: s.director?.music_cue?.curve || "soft_bed",
      rms: Number(Math.sqrt(sum / (b - a)).toFixed(5)),
    };
  });
}

export function synthesizeAudioBed(scene, outWavPath) {
  const dur = Math.max(1, Number(scene.meta?.duration_sec || 10));
  const n = Math.ceil(dur * SAMPLE_RATE);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const mood = resolveMood(scene);
  const idApplied = scene.director_plan?.identity_applied || scene.meta?.identity_dna || null;
  const bpm = Math.max(60, Math.min(180, Number(idApplied?.bpm || scene.audio?.bpm) || (mood === "upbeat_funk" ? 116 : mood === "tech_pulse" ? 112 : 92)));
  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const sfxSetting = String(idApplied?.sfx_intensity || scene.audio?.sfx_intensity || (scene.audio?.sfx_enabled === false ? "off" : "cinematic")).toLowerCase();
  const sfxScale = sfxSetting === "off" ? 0 : sfxSetting === "rich" ? 1.2 : sfxSetting === "subtle" ? 0.72 : 1.0;
  const scenes = Array.isArray(scene.scenes) ? scene.scenes : [];

  if (mood !== "none") {
    const prog = PROGRESSIONS[mood] || PROGRESSIONS.documentary_drone;
    let seed = 1337;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const chord = prog[Math.floor(t / barDur) % prog.length];
      const bp = (t % beatDur) / beatDur;
      const fade = Math.min(1, t / 0.45) * Math.min(1, (dur - t) / 0.8);
      const envGain = computeMusicEnvelope(t, scenes) * fade;

      let pL = 0, pR = 0;
      for (let c = 0; c < chord.length; c++) {
        const w = c === 0 ? 0.36 : 0.18;
        pL += Math.sin(2 * Math.PI * chord[c] * t + c * 0.4) * w;
        pR += Math.sin(2 * Math.PI * chord[c] * 1.003 * t + c * 0.9) * w;
      }
      const bass = Math.sin(2 * Math.PI * chord[0] * 0.5 * t) * Math.exp(-bp * (mood === "upbeat_funk" || mood === "tech_pulse" ? 4.5 : 2.6)) * 0.36;
      const af = chord[Math.floor(t / (beatDur / 2)) % chord.length] * (mood === "chiptune_8bit" ? 1 : 2);
      const ae = Math.exp(-((t % (beatDur / 2)) / (beatDur / 2)) * 7.5);
      const arp = mood === "chiptune_8bit" ? (Math.sin(2 * Math.PI * af * t) >= 0 ? 0.12 : -0.12) * ae : Math.sin(2 * Math.PI * af * t) * ae * 0.16;
      seed = (seed * 16807) % 2147483647;
      const perc =
        mood === "upbeat_funk" || mood === "tech_pulse" || mood === "chiptune_8bit"
          ? Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-bp * 22)) * (t % beatDur)) * Math.exp(-bp * 12) * 0.18 +
            ((seed / 2147483647) * 2 - 1) * Math.exp(-(((t + beatDur / 2) % beatDur) / beatDur) * 28) * 0.045
          : 0;

      L[i] = (pL * 0.48 + bass + arp * 0.78 + perc) * envGain;
      R[i] = (pR * 0.48 + bass + arp + perc) * envGain;
    }
  }

  let sfxCount = 0;
  if (sfxScale > 0) {
    scenes.forEach((s, i) => {
      const st = Number(s.start_sec) || 0;
      const cues = Array.isArray(s.director?.sfx_cues) && s.director.sfx_cues.length > 0
        ? s.director.sfx_cues
        : (i > 0 ? [{ type: s.sfx || "whoosh", at_offset_sec: 0, gain: 0.16 }] : []);
      cues.forEach((cue) => {
        const off = Number(cue?.at_offset_sec ?? cue?.offset_sec ?? 0) || 0;
        const absAt = st + Math.max(0, off);
        if (absAt >= dur - 0.05) return;
        dispatchSfx(L, R, cue, st, sfxScale);
        sfxCount++;
      });
    });
  }

  writeWavStereo16(outWavPath, L, R);
  const sceneRms = computeSceneRms(L, R, scenes);
  return { outWavPath, sampleRate: SAMPLE_RATE, channels: 2, durationSec: dur, mood, bpm, sfxLevel: sfxSetting, sfxCount, sceneRms };
}
