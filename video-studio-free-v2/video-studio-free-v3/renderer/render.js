/**
 * StudioFlow AI Video Studio Free v2 — Deterministic Parameterized Renderer
 * Usage:
 *   node render.js --scene scene.json [--words words.json] [--voice voice.wav] [--style dark-comedy] --out out/video.mp4 [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { validateScene, validateWords } from "./validate.js";
import { synthesizeAudioBed } from "./audio.js";
import { buildSrtCaptions } from "./captions.js";
import { getStyleModule } from "./styles/index.js";
import { runQa } from "./qa.js";

function parseArgs(argv) {
  const args = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--scene") args.scene = argv[++i];
    else if (k === "--words") args.words = argv[++i];
    else if (k === "--voice") args.voice = argv[++i];
    else if (k === "--style") args.style = argv[++i];
    else if (k === "--out") args.out = argv[++i];
    else if (k === "--dry-run") args.dryRun = true;
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.scene || !args.out) {
    console.error("Usage: node render.js --scene <scene.json> --out <out.mp4> [--words words.json] [--voice voice.wav] [--style id] [--dry-run]");
    process.exit(1);
  }

  const scene = JSON.parse(fs.readFileSync(args.scene, "utf8"));
  const wordsObj = args.words && fs.existsSync(args.words) ? JSON.parse(fs.readFileSync(args.words, "utf8")) : null;

  const sErrs = validateScene(scene);
  const wErrs = validateWords(wordsObj);
  if (sErrs.length || wErrs.length) {
    console.error("Contract validation failed:\n- " + [...sErrs, ...wErrs].join("\n- "));
    process.exit(1);
  }

  const outDir = path.dirname(path.resolve(args.out));
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(outDir, "_tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  const styleId = args.style || scene.meta.style || "dark-comedy";
  const styleMod = getStyleModule(styleId);
  const { width, height, fps, duration_sec: durationSec } = scene.meta;

  const bedWav = path.join(tmpDir, "bed.wav");
  const srtPath = path.join(tmpDir, "captions.srt");
  synthesizeAudioBed(scene, bedWav);
  const createdSrt = buildSrtCaptions(scene, wordsObj, srtPath);

  console.log(`[render] Style=${styleMod.id} | ${width}x${height} @ ${fps}fps | ${durationSec}s | dryRun=${args.dryRun}`);

  // Build deterministic FFmpeg command
  const videoFilter = styleMod.buildFilter(width, height, fps, durationSec);
  const ffmpegArgs = ["-y", "-f", "lavfi", "-i", videoFilter];

  const hasVoice = args.voice && fs.existsSync(args.voice);
  if (hasVoice) {
    ffmpegArgs.push("-i", args.voice);
    ffmpegArgs.push("-i", bedWav);
    ffmpegArgs.push(
      "-filter_complex",
      "[2:a]volume=0.35[bed];[1:a][bed]amix=inputs=2:duration=first:dropout_transition=2[aout]",
      "-map",
      "0:v",
      "-map",
      "[aout]"
    );
  } else {
    ffmpegArgs.push("-i", bedWav, "-map", "0:v", "-map", "1:a");
  }

  ffmpegArgs.push(
    "-t",
    String(durationSec),
    "-c:v",
    "libx264",
    "-preset",
    args.dryRun ? "ultrafast" : "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    args.out
  );

  execFileSync("ffmpeg", ffmpegArgs, { stdio: "pipe" });

  // Sidecar metadata & QA gate
  const qa = runQa(args.out, scene);
  const manifest = {
    ok: qa.ok,
    style: styleMod.id,
    out: args.out,
    captions_srt: createdSrt || null,
    voice_used: Boolean(hasVoice),
    qa,
  };
  fs.writeFileSync(args.out + ".qa.json", JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest, null, 2));

  if (!qa.ok) {
    console.error("[render] QA gate FAILED");
    process.exit(1);
  }
}

main();
