import fs from "node:fs";
const SAMPLE_RATE = 24000;
const PROGRESSIONS = {
  documentary_drone: [[110,164.81,220,261.63],[87.31,130.81,174.61,220],[98,146.83,196,246.94],[82.41,123.47,164.81,196]],
  lofi_warm: [[130.81,164.81,196,246.94],[110,130.81,164.81,196],[146.83,174.61,220,261.63],[98,146.83,196,220]],
  tech_pulse: [[146.83,220,293.66,329.63],[116.54,174.61,233.08,293.66],[130.81,196,261.63,329.63],[110,164.81,220,261.63]],
  upbeat_funk: [[164.81,196,246.94,293.66],[146.83,185,220,261.63],[130.81,164.81,196,246.94],[123.47,164.81,196,246.94]],
  dramatic_tension: [[98,116.54,146.83,196],[92.5,116.54,146.83,185],[87.31,116.54,146.83,174.61],[82.41,123.47,155.56,196]],
  chiptune_8bit: [[261.63,329.63,392,523.25],[220,261.63,329.63,440],[174.61,220,261.63,349.23],[196,246.94,293.66,392]],
  ambient_minimal: [[130.81,196,261.63,329.63],[110,164.81,220,261.63],[146.83,220,293.66,329.63],[123.47,196,246.94,293.66]],
};
function writeWavStereo16(p, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write("RIFF",0); b.writeUInt32LE(36+n*4,4); b.write("WAVE",8); b.write("fmt ",12);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(2,22);
  b.writeUInt32LE(SAMPLE_RATE,24); b.writeUInt32LE(SAMPLE_RATE*4,28);
  b.writeUInt16LE(4,32); b.writeUInt16LE(16,34); b.write("data",36); b.writeUInt32LE(n*4,40);
  for (let i=0;i<n;i++) {
    b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,L[i]))*32767),44+i*4);
    b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,R[i]))*32767),44+i*4+2);
  }
  fs.writeFileSync(p, b);
}
function resolveMood(scene) {
  const m = String(scene.audio?.music_mood || "").toLowerCase();
  if (m === "none") return "none";
  if (PROGRESSIONS[m]) return m;
  const st = String(scene.meta?.style || "").toLowerCase();
  if (st.includes("8bit")) return "chiptune_8bit";
  if (st.includes("comedy")) return "upbeat_funk";
  if (st.includes("debate")) return "dramatic_tension";
  if (st.includes("kinetic") || st.includes("keynote") || st.includes("glass")) return "tech_pulse";
  if (st.includes("whiteboard") || st.includes("chat") || st.includes("podcast")) return "lofi_warm";
  return "documentary_drone";
}
function addWhoosh(L, R, st, g) {
  const s = Math.floor(st*SAMPLE_RATE), len = Math.floor(0.28*SAMPLE_RATE);
  let lp=0, seed=9187;
  for (let i=0;i<len;i++) {
    const k=s+i; if (k<0||k>=L.length) continue;
    seed=(seed*16807)%2147483647; lp=lp*0.86+((seed/2147483647)*2-1)*0.14;
    const e = Math.sin((Math.PI*i)/len)**1.4, pan=i/len;
    L[k]+=lp*e*g*(1-pan*0.4); R[k]+=lp*e*g*(0.6+pan*0.4);
  }
}
function addPop(L, R, st, f, g) {
  const s = Math.floor(st*SAMPLE_RATE), len = Math.floor(0.16*SAMPLE_RATE);
  for (let i=0;i<len;i++) {
    const k=s+i; if (k<0||k>=L.length) continue;
    const t=i/SAMPLE_RATE, e=Math.exp(-t*24)*Math.min(1,i/120);
    const v=(Math.sin(2*Math.PI*f*t)+0.35*Math.sin(2*Math.PI*f*1.5*t))*e*g;
    L[k]+=v; R[k]+=v;
  }
}
export function synthesizeAudioBed(scene, outWavPath) {
  const dur = Math.max(1, Number(scene.meta?.duration_sec || 10));
  const n = Math.ceil(dur*SAMPLE_RATE), L = new Float32Array(n), R = new Float32Array(n);
  const mood = resolveMood(scene);
  const bpm = Math.max(68, Math.min(156, Number(scene.audio?.bpm) || (mood==="upbeat_funk"?116:mood==="tech_pulse"?112:96)));
  const beatDur = 60/bpm, barDur = beatDur*4;
  const sfx = scene.audio?.sfx_intensity || (scene.audio?.sfx_enabled===false?"off":"subtle");
  if (mood !== "none") {
    const prog = PROGRESSIONS[mood] || PROGRESSIONS.documentary_drone;
    let seed = 1337;
    for (let i=0;i<n;i++) {
      const t=i/SAMPLE_RATE, chord=prog[Math.floor(t/barDur)%prog.length];
      const bp=(t%beatDur)/beatDur, fade=Math.min(1,t/0.65)*Math.min(1,(dur-t)/0.9);
      let pL=0, pR=0;
      for (let c=0;c<chord.length;c++) { const w=c===0?0.36:0.18; pL+=Math.sin(2*Math.PI*chord[c]*t+c*0.4)*w; pR+=Math.sin(2*Math.PI*chord[c]*1.003*t+c*0.9)*w; }
      const bass = Math.sin(2*Math.PI*chord[0]*0.5*t)*Math.exp(-bp*(mood==="upbeat_funk"||mood==="tech_pulse"?4.5:2.6))*0.34;
      const af = chord[Math.floor(t/(beatDur/2))%chord.length]*(mood==="chiptune_8bit"?1:2);
      const ae = Math.exp(-((t%(beatDur/2))/(beatDur/2))*7.5);
      const arp = mood==="chiptune_8bit" ? (Math.sin(2*Math.PI*af*t)>=0?0.12:-0.12)*ae : Math.sin(2*Math.PI*af*t)*ae*0.16;
      seed=(seed*16807)%2147483647;
      const perc = (mood==="upbeat_funk"||mood==="tech_pulse"||mood==="chiptune_8bit")
        ? Math.sin(2*Math.PI*(55+90*Math.exp(-bp*22))*(t%beatDur))*Math.exp(-bp*12)*0.18 + ((seed/2147483647)*2-1)*Math.exp(-(((t+beatDur/2)%beatDur)/beatDur)*28)*0.045 : 0;
      const m = 0.24*fade;
      L[i]=(pL*0.45+bass+arp*0.8+perc)*m; R[i]=(pR*0.45+bass+arp+perc)*m;
    }
  }
  if (sfx !== "off") {
    const wg=sfx==="rich"?0.2:0.12, cg=sfx==="rich"?0.14:0.08;
    (scene.scenes||[]).forEach((s,i)=>{ const st=Number(s.start_sec)||0; if (i>0) { addWhoosh(L,R,Math.max(0,st-0.12),wg); if (s.sfx&&s.sfx!=="none"&&s.sfx!=="whoosh") addPop(L,R,st+0.02,i%2===0?660:784,cg); }});
  }
  writeWavStereo16(outWavPath, L, R);
  return { outWavPath, sampleRate: SAMPLE_RATE, channels: 2, durationSec: dur, mood, bpm, sfxLevel: sfx };
}
