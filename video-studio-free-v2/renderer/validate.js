/**
 * Contract validator for scene.json and optional words.json.
 * Usage: node validate.js <scene.json> [words.json]
 */
import fs from "node:fs";

const FORBIDDEN_PRICE_PATTERNS = [
  /\b12[,.\s]?000\b/i,
  /\b25[,.\s]?000\b/i,
  /\b45[,.\s]?000\b/i,
  /\b\d+\s*(egp|ج\.?م|جنيه|usd|\$)\b/i,
];

export function validateScene(scene) {
  const errors = [];
  if (!scene || typeof scene !== "object") {
    return ["scene.json must be a JSON object"];
  }
  const meta = scene.meta;
  if (!meta || typeof meta !== "object") {
    errors.push("Missing required object: meta");
  } else {
    if (!meta.title) errors.push("meta.title is required");
    if (!["9:16", "16:9", "1:1", "4:5"].includes(meta.aspect_ratio)) {
      errors.push(`Invalid meta.aspect_ratio: ${meta.aspect_ratio}`);
    }
    if (!Number.isFinite(meta.width) || meta.width < 320) errors.push("meta.width must be >= 320");
    if (!Number.isFinite(meta.height) || meta.height < 180) errors.push("meta.height must be >= 180");
    if (![24, 30, 60].includes(Number(meta.fps))) errors.push(`Invalid meta.fps: ${meta.fps}`);
    if (!Number.isFinite(meta.duration_sec) || meta.duration_sec < 3 || meta.duration_sec > 1800) {
      errors.push("meta.duration_sec must be between 3 and 600");
    }
  }

  if (!Array.isArray(scene.scenes) || scene.scenes.length === 0) {
    errors.push("scenes must be a non-empty array");
  } else {
    scene.scenes.forEach((s, idx) => {
      if (!s.id) errors.push(`scenes[${idx}].id missing`);
      if (!Number.isFinite(s.start_sec) || !Number.isFinite(s.end_sec) || s.end_sec <= s.start_sec) {
        errors.push(`scenes[${idx}] invalid time range: ${s.start_sec} -> ${s.end_sec}`);
      }
      if (!s.narration && !s.headline) {
        errors.push(`scenes[${idx}] must have narration or headline`);
      }
      if (meta?.no_prices_rule || meta?.madar_no_prices) {
        const text = `${s.narration || ""} ${s.headline || ""} ${s.on_screen || ""}`;
        if (FORBIDDEN_PRICE_PATTERNS.some((re) => re.test(text))) {
          errors.push(`scenes[${idx}] violates optional no-prices brand rule (found currency/price text)`);
        }
      }
    });
  }
  return errors;
}

export function validateWords(wordsObj) {
  if (!wordsObj) return [];
  if (!Array.isArray(wordsObj.words)) return ["words.json must contain a 'words' array"];
  const errors = [];
  wordsObj.words.forEach((w, i) => {
    if (typeof w.word !== "string") errors.push(`words[${i}].word must be a string`);
    if (!Number.isFinite(w.start) || !Number.isFinite(w.end) || w.end < w.start) {
      errors.push(`words[${i}] invalid timestamps`);
    }
  });
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const scenePath = process.argv[2];
  const wordsPath = process.argv[3];
  if (!scenePath) {
    console.error("Usage: node validate.js <scene.json> [words.json]");
    process.exit(1);
  }
  const scene = JSON.parse(fs.readFileSync(scenePath, "utf8"));
  const sErrs = validateScene(scene);
  let wErrs = [];
  if (wordsPath && fs.existsSync(wordsPath)) {
    const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
    wErrs = validateWords(words);
  }
  const all = [...sErrs, ...wErrs];
  if (all.length) {
    console.error("Validation FAILED:\n- " + all.join("\n- "));
    process.exit(1);
  }
  console.log(`Validation PASSED: ${scene.scenes.length} scenes, ${scene.meta.width}x${scene.meta.height} @ ${scene.meta.fps}fps (${scene.meta.duration_sec}s)`);
}
