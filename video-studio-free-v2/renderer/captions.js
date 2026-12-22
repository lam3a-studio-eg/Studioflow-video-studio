/**
 * SRT / ASS connected RTL Arabic caption builder respecting 9:16 safe zones.
 */
import fs from "node:fs";

function formatSrtTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(Math.floor(s % 60)).padStart(2, "0");
  const ms = String(Math.round((s - Math.floor(s)) * 1000)).padStart(3, "0");
  return `${hh}:${mm}:${ss},${ms}`;
}

export function buildSrtCaptions(scene, wordsObj, outSrtPath) {
  const mode = scene.meta?.captions || "rtl_karaoke";
  if (mode === "none") return null;

  const lines = [];
  const words = wordsObj?.words || [];
  if (words.length > 0 && mode === "rtl_karaoke") {
    // Group into tight 3-4 word karaoke chunks
    const chunkSize = 3;
    for (let i = 0; i < words.length; i += chunkSize) {
      const chunk = words.slice(i, i + chunkSize);
      const start = chunk[0].start;
      const end = chunk[chunk.length - 1].end;
      const text = chunk.map((w) => w.word).join(" ");
      lines.push(`${Math.floor(i / chunkSize) + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n\u202B${text}\u202C\n`);
    }
  } else {
    (scene.scenes || []).forEach((s, idx) => {
      const text = s.narration || s.headline || "";
      lines.push(`${idx + 1}\n${formatSrtTime(s.start_sec)} --> ${formatSrtTime(s.end_sec)}\n\u202B${text}\u202C\n`);
    });
  }

  fs.writeFileSync(outSrtPath, lines.join("\n"), "utf8");
  return outSrtPath;
}
