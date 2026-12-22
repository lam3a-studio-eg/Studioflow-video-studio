/**
 * ffprobe QA verification gate.
 * Usage: node qa.js <video.mp4> <scene.json>
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

export function runQa(videoPath, scene) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Output MP4 not found: ${videoPath}`);
  }
  const raw = execFileSync(
    "ffprobe",
    ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", videoPath],
    { encoding: "utf8" }
  );
  const probe = JSON.parse(raw);
  const vStream = probe.streams?.find((s) => s.codec_type === "video");
  const aStream = probe.streams?.find((s) => s.codec_type === "audio");
  const duration = Number(probe.format?.duration || 0);
  const expectedDur = Number(scene.meta?.duration_sec || 0);

  const checks = [
    { name: "video_stream", pass: Boolean(vStream), detail: vStream?.codec_name || "missing" },
    { name: "h264_codec", pass: vStream?.codec_name === "h264", detail: vStream?.codec_name || "missing" },
    { name: "resolution", pass: vStream?.width === scene.meta.width && vStream?.height === scene.meta.height, detail: `${vStream?.width}x${vStream?.height} (expected ${scene.meta.width}x${scene.meta.height})` },
    { name: "audio_stream", pass: Boolean(aStream), detail: aStream?.codec_name || "missing" },
    { name: "aac_codec", pass: aStream?.codec_name === "aac", detail: aStream?.codec_name || "missing" },
    { name: "duration_tolerance", pass: Math.abs(duration - expectedDur) <= 1.5, detail: `${duration.toFixed(2)}s vs expected ${expectedDur}s` },
  ];

  const failed = checks.filter((c) => !c.pass);
  return { ok: failed.length === 0, duration, size_bytes: Number(probe.format?.size || 0), checks, failed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const videoPath = process.argv[2];
  const scenePath = process.argv[3];
  const scene = JSON.parse(fs.readFileSync(scenePath, "utf8"));
  const result = runQa(videoPath, scene);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);
}
