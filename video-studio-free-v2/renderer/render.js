import { applyMasterDirector } from "./director.js";
/**
 * StudioFlow AI v4 — Real Headless Chromium + FFmpeg Deterministic Renderer.
 * Replaces the old FFmpeg drawbox placeholder with real animated HTML/CSS/SVG/Canvas
 * Arabic RTL typography + real Arabic Voice Studio narration sync + soft ambient pad.
 *
 * Usage:
 *   node render.js --scene scene.json [--words words.json] [--voice voice.wav] [--style id] --out out/video.mp4 [--dry-run] [--require-voice] [--sample-fps 15]
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateScene, validateWords } from "./validate.js";
import { synthesizeAudioBed } from "./audio.js";
import { buildSrtCaptions } from "./captions.js";
import { launchChromium } from "./cdp.js";
import { generatePerSceneVoice } from "./voice.js";
import { runQa } from "./qa.js";
import { fetchMediaForScenes } from "./media-fetch.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = { dryRun: false, requireVoice: false, renderFps: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--scene") args.scene = argv[++i];
    else if (k === "--words") args.words = argv[++i];
    else if (k === "--voice") args.voice = argv[++i];
    else if (k === "--style") args.style = argv[++i];
    else if (k === "--out") args.out = argv[++i];
    else if (k === "--dry-run") args.dryRun = true;
    else if (k === "--require-voice") args.requireVoice = true;
    else if (k === "--render-fps") args.renderFps = Number(argv[++i]);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.scene || !args.out) {
    console.error("Usage: node render.js --scene <scene.json> --out <out.mp4> [--words words.json] [--voice voice.wav] [--style id] [--dry-run] [--require-voice]");
    process.exit(1);
  }

  let scene = JSON.parse(fs.readFileSync(args.scene, "utf8"));
  let wordsObj = args.words && fs.existsSync(args.words) ? JSON.parse(fs.readFileSync(args.words, "utf8")) : { words: [] };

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

  if (args.style) scene.meta.style = args.style;

  // 1. Voiceover acquisition (provided file > Arabic Voice Studio API > explicit error if required)
  let voiceWav = args.voice && fs.existsSync(args.voice) ? args.voice : null;
  let voiceSource = voiceWav ? "provided_wav" : "none";
  if (!voiceWav) {
    if (!scene.director_plan || scene.director_plan.version !== "9.5.0-stickman-flux") {
    scene = applyMasterDirector(scene);
    console.log(`[director] Active stack (${scene.director_plan.platform_skill.id} + ${scene.director_plan.style_skill.id}): ${scene.director_plan.active_skills.map((k) => k.id).join(", ")}`);
  }
  const vRes = await generatePerSceneVoice(scene, path.join(tmpDir, "tts"), {
      requireVoice: args.requireVoice && !args.dryRun,
    });
    if (vRes.ok) {
      voiceWav = vRes.voiceWav;
      voiceSource = "arabic_voice_studio";
      scene = vRes.updatedScene;
      if (vRes.words?.words?.length) wordsObj = vRes.words;
      console.log(`[render] Generated real Arabic narration via Arabic Voice Studio (${vRes.durationSec}s synced 1:1)`);
    } else {
      console.log(`[render] Voiceover not generated (${vRes.reason}) — continuing with clean ambient pad`);
    }
  }

  const { width, height, fps: outFps, duration_sec: durationSec } = scene.meta;
  // Capture smoothly via Chromium (default 15fps capture encoded to target 30fps MP4 for fast CI renders!)
  const captureFps = Math.max(5, Math.min(outFps, args.renderFps || (durationSec > 180 ? 10 : (args.dryRun ? 10 : 15))));
  const totalFrames = Math.max(1, Math.ceil(durationSec * captureFps));

  // 1b. Fetch copyright-free archival/stock media
  const mediaMode = String(scene.meta?.media_mode || "auto").toLowerCase();
  const allowArchival = scene.meta?.allow_archival_footage !== false && mediaMode !== "graphics_only" && !args.dryRun;
  if (allowArchival) {
    try {
      const mRes = await fetchMediaForScenes(scene, path.join(tmpDir, "media"), { enabled: true, mediaMode });
      if (mRes && mRes.updatedScene) scene = mRes.updatedScene;
      console.log("[render] Media fetch done | matched=" + (mRes?.matched || 0) + " | attributions=" + (mRes?.attributionsPath || "none"));
    } catch (err) {
      console.warn("[render] Media fetch skipped:", err?.message || err);
    }
  }

  // 1c. Hybrid AI Storyboard fetch (STRICTLY stickman / stickman-2d ONLY, graceful fallback to custom_svg)
  const sbStyle = String(scene.meta?.style || "").toLowerCase();
  const workerBase = String(process.env.STUDIO_WORKER_URL || scene.meta?.worker_api_url || "").replace(/\/+$/, "");
  if ((sbStyle === "stickman" || sbStyle === "stickman-2d") && workerBase && !args.dryRun && Array.isArray(scene.scenes)) {
    const sbDir = path.join(tmpDir, "storyboard");
    fs.mkdirSync(sbDir, { recursive: true });
    const sbCache = new Map();
    let sbFetched = 0;
    let sbFallback = 0;
    for (let i = 0; i < scene.scenes.length; i++) {
      const sc = scene.scenes[i];
      if (!sc || sc.image_data_url || sc.image_url || sc.image_local_path || !sc.image_prompt) continue;
      const aspect = scene.meta?.aspect_ratio || "9:16";
      const cacheKey = `${aspect}|${sc.image_prompt}`;
      try {
        let dataUrl = sbCache.get(cacheKey);
        if (!dataUrl) {
          const resp = await fetch(`${workerBase}/api/generate-image`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ prompt: sc.image_prompt, aspect }),
          });
          if (resp.ok) {
            const j = await resp.json();
            if (j && j.ok && typeof j.data_url === "string" && j.data_url.startsWith("data:image/")) {
              dataUrl = j.data_url;
              sbCache.set(cacheKey, dataUrl);
            }
          }
        }
        if (dataUrl) {
          const m = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/s);
          if (m) {
            const ext = m[1].toLowerCase().includes("png") ? "png" : (m[1].toLowerCase().includes("webp") ? "webp" : "jpg");
            const outFile = path.join(sbDir, `s${i}.${ext}`);
            fs.writeFileSync(outFile, Buffer.from(m[2], "base64"));
            sc.image_local_path = `file://${path.resolve(outFile)}`;
            sc.image_mime = `image/${m[1]}`;
            sbFetched++;
            continue;
          }
        }
        sbFallback++;
      } catch {
        sbFallback++;
      }
    }
    console.log(`[storyboard] style=${sbStyle} | fetched=${sbFetched} | fallback_svg=${sbFallback}`);
  }

  // 2. Synthesize soft ambient bed + subtle transition whoosh
  const bedWav = path.join(tmpDir, "bed.wav");
  const srtPath = path.join(tmpDir, "captions.srt");
  // Re-run Master Director after media fetch so archival_photo/video visual_modes reflect verified matched media
  scene = applyMasterDirector(scene);
  const bedRes = synthesizeAudioBed(scene, bedWav);
  console.log(`[audio] Dynamic score=${bedRes.mood} bpm=${bedRes.bpm} sfx=${bedRes.sfxCount} sceneRMS=${(bedRes.sceneRms || []).map((r) => `${r.beat}:${r.rms}`).join(", ")}`);
  const createdSrt = buildSrtCaptions(scene, wordsObj, srtPath);

  // 3. Launch Headless Chromium & load template.html
  const templateUrl = `file://${path.resolve(__dirname, "template.html")}`;
  console.log(`[render] Chromium HTML/SVG render | style=${scene.meta.style} | ${width}x${height} | capture=${captureFps}fps -> out=${outFps}fps | ${durationSec}s (${totalFrames} frames) | voice=${voiceSource}`);
  const browser = await launchChromium({ width, height });

  // 4. Spawn FFmpeg reading PNG frames on stdin
  const ffmpegArgs = [
    "-y",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "-framerate",
    String(captureFps),
    "-i",
    "pipe:0",
  ];

  if (voiceWav) {
    ffmpegArgs.push("-i", voiceWav, "-i", bedWav);
    ffmpegArgs.push(
      "-filter_complex",
      "[1:a]aformat=channel_layouts=stereo,volume=1.0,asplit=2[vo_sc][vo_mix];" +
      "[2:a]aformat=channel_layouts=stereo,volume=0.52[bed_raw];" +
      "[bed_raw][vo_sc]sidechaincompress=threshold=0.09:ratio=2.2:attack=50:release=400[bed_duck];" +
      "[vo_mix][bed_duck]amix=inputs=2:duration=longest:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[aout]",
      "-map",
      "0:v",
      "-map",
      "[aout]"
    );
  } else {
    ffmpegArgs.push("-i", bedWav, "-filter_complex", "[1:a]loudnorm=I=-16:TP=-1.5:LRA=11[aout]", "-map", "0:v", "-map", "[aout]");
  }

  ffmpegArgs.push(
    "-r",
    String(outFps),
    "-t",
    String(durationSec),
    "-c:v",
    "libx264",
    "-preset",
    args.dryRun ? "ultrafast" : "veryfast",
    "-crf",
    "22",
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

  const ff = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "ignore", "pipe"] });
  let ffErr = "";
  ff.stderr.on("data", (d) => (ffErr += d.toString()));

  try {
    await browser.send("Page.navigate", { url: templateUrl });
    await new Promise((r) => setTimeout(r, 350));
    const initRes = await browser.send("Runtime.evaluate", {
      expression: `window.__STUDIO_INIT__(${JSON.stringify(scene)}, ${JSON.stringify(wordsObj)}, ${width}, ${height});`,
      returnByValue: true,
      awaitPromise: true,
    });
    if (initRes?.exceptionDetails) {
      throw new Error("template.html __STUDIO_INIT__ threw: " + (initRes.exceptionDetails.text || "JS error"));
    }
    const readyCheck = await browser.send("Runtime.evaluate", {
      expression: "({ ready: Boolean(window.__STUDIO_READY__), hasSeek: typeof window.__STUDIO_SEEK__ === 'function', style: document.body.dataset.style || '', hostLen: (document.getElementById('visualHost')?.innerHTML || '').length, chapter: document.getElementById('chapterPill')?.textContent || '' })",
      returnByValue: true,
    });
    const rc = readyCheck?.result?.value || {};
    if (!rc.ready || !rc.hasSeek || rc.hostLen === 0) {
      throw new Error("FAIL-FAST: template.html not initialized: " + JSON.stringify(rc));
    }
    console.log("[render] Template OK:", rc.chapter, "style=" + rc.style, "visualBytes=" + rc.hostLen);

    for (let f = 0; f < totalFrames; f++) {
      const tSec = f / captureFps;
      await browser.send("Runtime.evaluate", {
        expression: `window.__STUDIO_SEEK__(${tSec});`,
      });
      const shot = await browser.send("Page.captureScreenshot", { format: "png" });
      const pngBuf = Buffer.from(shot.data, "base64");
      if (!ff.stdin.write(pngBuf)) {
        await new Promise((resolve) => ff.stdin.once("drain", resolve));
      }
      if (f === 0 || f === totalFrames - 1 || (f + 1) % captureFps === 0) {
        console.log(`[render] Frame ${f + 1}/${totalFrames} (t=${tSec.toFixed(1)}s)`);
      }
    }
  } finally {
    ff.stdin.end();
    await browser.close();
  }

  const exitCode = await new Promise((resolve) => ff.on("close", resolve));
  if (exitCode !== 0) {
    throw new Error(`FFmpeg failed (exit ${exitCode}): ${ffErr.slice(-600)}`);
  }

  // 5. Run ffprobe QA gate
  try {
    const resolvedPath = path.join(path.dirname(args.scene), "scene.resolved.json");
    fs.writeFileSync(resolvedPath, JSON.stringify(scene, null, 2), "utf8");
    console.log("[render] Saved voice-synced scene -> " + resolvedPath);
  } catch (e) {
    console.warn("[render] Could not save scene.resolved.json:", e?.message || e);
  }
  const qa = runQa(args.out, scene);
  const manifest = {
    ok: qa.ok,
    renderer: "chromium-html-svg-v4",
    style: scene.meta.style,
    out: args.out,
    captions_srt: createdSrt || null,
    voice_source: voiceSource,
    capture_fps: captureFps,
    out_fps: outFps,
    qa,
  };
  fs.writeFileSync(args.out + ".qa.json", JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest, null, 2));

  if (!qa.ok) {
    console.error("[render] QA gate FAILED");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[render] FATAL:", err.message || err);
  process.exit(1);
});
