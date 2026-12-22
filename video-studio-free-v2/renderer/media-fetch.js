/**
 * StudioFlow AI v7.0 — Zero-key copyright-free archival & stock media fetcher
 * with STRICT historical & topical relevance scoring and modern-logo rejection.
 *
 * Sources:
 *   1. Wikimedia Commons (commons.wikimedia.org) — free-license historical photography & video
 *   2. Internet Archive (archive.org) — public domain / CC0 / CC BY newsreels & Prelinger films
 *   3. Optional Pexels / Pixabay APIs ONLY when env vars PEXELS_API_KEY / PIXABAY_API_KEY are set
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const UA = "StudioFlowAI/8.0 (educational documentary renderer; free-license archival fetcher)";
const ALLOWED_RE = /(public\s*domain|\bpd[-_\s]|\bcc0\b|\bcc\s*by(?:[-\s]sa)?\s*\d|\bcreative\s*commons\s*zero)/i;
const REJECT_LIC_RE = /(\bnc\b|non[-\s]?commercial|\bnd\b|no[-\s]?deriv|fair\s*use|all\s*rights\s*reserved|copyrighted)/i;

// Hard-reject modern TV logos, broadcast watermarks, icons, flags, seals, vectors, etc.
export const JUNK_MEDIA_RE = /(?:^|[\s_\-.(\[])(logo|logos|icon|icons|emblem|seal|coat[\s_-]?of[\s_-]?arms|flag[\s_-]?of|roundel|insignia|badge|stamp|watermark|banner|header|thumbnail|button|favicon|symbol|glyph|svg|vector|diagram|chart|graph|silhouette|clipart|cartoon|meme|screenshot|poster[\s_-]?modern|merchandise|t-shirt|mug|deutsche[\s_-]?welle|\bdw\b|bbc|cnn|nbc|cbs|abc[\s_-]?news|fox[\s_-]?news|reuters|associated[\s_-]?press|aljazeera|al[\s_-]?jazeera|rt[\s_-]?news|euronews|sky[\s_-]?news|france[\s_-]?24|youtube|tiktok|instagram|facebook|twitter|wikipedia)(?:$|[\s_\-.)\]])/i;

const HISTORICAL_BONUS_RE = /(bundesarchiv|nara|national\s+archives|usmc|u\.s\.\s*navy|u\.s\.\s*army|signal\s+corps|imperial\s+war\s+museum|royal\s+air\s+force|library\s+of\s+congress|restoration|archival|archive|historical|war\s+museum|liberation|surrender|troops|soldiers|tanks|aircraft|battlefield|newsreel|prelinger|19\d\d)/i;

const MIN_RELEVANCE_SCORE = 34;

// v8.0 Hard-reject pharmaceutical / product ads (fixes Burroughs Wellcome 1939 ad bug!)
export const AD_PRODUCT_RE = /(?:^|[\s_\-.(\[])(chemist|druggist|burroughs|wellcome|tablet|tabloid|medicine|medicament|pharmacy|pharmaceutical|catalogue|catalog|advertisement|advert|price[\s_-]?list|product[\s_-]?ad|brochure|leaflet|ergometrine|vitamin|tonic|elixir|capsule|pills?|bottle|packaging|label[\s_-]?of)(?:$|[\s_\-.)\]])/i;

// v8.0 Hard-reject modern politics/brands when topic is historical pre-1990 (fixes Trump Air Force One bug!)
export const MODERN_POLITICS_RE = /(?:^|[\s_\-.(\[])(trump|biden|obama|clinton|bush|putin|macron|zelensky|netanyahu|air[\s_-]?force[\s_-]?one|iphone|ipad|tesla|spacex|covid|coronavirus|pandemic|smartphone|laptop|uber|airbnb|modern[\s_-]?day|contemporary)(?:$|[\s_\-.)\]])/i;

export function extractTopicEraAnchor(scene = {}) {
  const title = String(scene.meta?.title || "");
  const allText = `${title} ${(scene.scenes || []).map((s) => `${s.headline || ""} ${s.narration || ""} ${s.broll_query || ""}`).join(" ")}`;
  const lower = allText.toLowerCase();
  const years = extractYears(allText);
  const histYears = years.filter((y) => y < 1995);

  if (/(world war ii|world war 2|wwii|ww2|الحرب العالمية الثانية|1939|1941|1944|1945|بولندا|برلين|باريس)/.test(lower)) {
    return { anchor: "World War II", minYear: 1938, maxYear: 1946, isHistorical: true, years: [1939, 1945] };
  }
  if (/(world war i|world war 1|wwi|ww1|الحرب العالمية الأولى|1914|1918)/.test(lower)) {
    return { anchor: "World War I", minYear: 1914, maxYear: 1919, isHistorical: true, years: [1914, 1918] };
  }
  if (histYears.length > 0) {
    const lo = Math.min(...histYears);
    const hi = Math.max(...histYears);
    return { anchor: `${lo}${hi > lo ? `-${hi}` : ""}`, minYear: Math.max(1800, lo - 3), maxYear: Math.min(1995, hi + 3), isHistorical: true, years: histYears };
  }
  return { anchor: "", minYear: 1800, maxYear: 2030, isHistorical: false, years: [] };
}

/**
 * Measure mean pixel luminance (0–255) of a downloaded image using FFmpeg raw gray output.
 * Returns null if FFmpeg probe fails, otherwise 0..255.
 */
export function measureImageLuminance(imgPath) {
  try {
    const raw = execFileSync(
      "ffmpeg",
      ["-v", "error", "-i", imgPath, "-vf", "scale=48:48,format=gray", "-f", "rawvideo", "-frames:v", "1", "pipe:1"],
      { maxBuffer: 64 * 1024 }
    );
    if (!raw || raw.length === 0) return null;
    let sum = 0;
    for (let i = 0; i < raw.length; i++) sum += raw[i];
    return Number((sum / raw.length).toFixed(1));
  } catch {
    return null;
  }
}

export function isAcceptableBrightness(imgPath) {
  const luma = measureImageLuminance(imgPath);
  if (luma === null) return { ok: true, luma: null };
  // Reject pitch-black (< 28) or washed-out blank white (> 238)
  if (luma < 28) return { ok: false, luma, reason: `too_dark (luma=${luma})` };
  if (luma > 238) return { ok: false, luma, reason: `too_bright (luma=${luma})` };
  return { ok: true, luma };
}

export function isFreeLicense(label = "") {
  const s = String(label || "").trim();
  if (!s || REJECT_LIC_RE.test(s)) return false;
  return ALLOWED_RE.test(s);
}

export function isJunkMediaCandidate(title = "", description = "", mime = "", url = "") {
  const t = String(title || "").toLowerCase();
  const m = String(mime || "").toLowerCase();
  const u = String(url || "").toLowerCase();
  if (m.includes("svg") || u.endsWith(".svg") || u.endsWith(".gif") || m.includes("gif")) return true;
  if (JUNK_MEDIA_RE.test(t) || AD_PRODUCT_RE.test(t)) return true;
  if (AD_PRODUCT_RE.test(String(description || "").slice(0, 320))) return true;
  const d = String(description || "").slice(0, 260).toLowerCase();
  if (/\b(logo of|icon of|coat of arms of|flag of|deutsche welle|tv station logo|broadcast logo)\b/i.test(d)) return true;
  return false;
}

const EN_STOP = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "over", "about",
  "your", "our", "was", "were", "are", "not", "but", "has", "have", "archival",
  "footage", "video", "image", "photo", "clip", "scene", "stock", "picture",
  "black", "white", "historic", "historical", "history", "showing", "view",
]);

function extractTokens(text = "") {
  return [...new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !EN_STOP.has(w))
  )];
}

export function extractYears(text = "") {
  const matches = String(text || "").match(/\b(1[89]\d{2}|20[0-2]\d)\b/g) || [];
  return [...new Set(matches.map(Number))];
}

/**
 * Computes strict historical + topical relevance score.
 * Returns -100 if candidate is junk (logo, icon, modern broadcast graphic, etc.).
 */
export function scoreCandidate(cand, query = "", sceneContext = "", eraInfo = null) {
  const title = String(cand.title || "");
  const desc = String(cand.description || "");
  const cats = String(cand.categories || "");
  const mime = String(cand.mime || "");
  const url = String(cand.download_url || "");

  if (isJunkMediaCandidate(title, desc, mime, url)) return -100;
  const hayAll = `${title} ${desc} ${cats}`.toLowerCase();
  const isHistTopic = Boolean(eraInfo?.isHistorical) || (extractYears(`${query} ${sceneContext}`).some((y) => y < 1990));
  const polMatch = hayAll.match(MODERN_POLITICS_RE);
  if (polMatch && !`${query} ${sceneContext}`.toLowerCase().includes(polMatch[1].toLowerCase())) return -120;
  if ((eraInfo?.era_mode === "historical" || (eraInfo?.era_mode !== "modern" && isHistTopic)) && cand.date) {
    const cy = extractYears(String(cand.date));
    if (cy.length > 0 && Math.min(...cy) >= 2005) return -90;
  }

  const haystack = `${title} ${desc} ${cats}`.toLowerCase();
  const queryTokens = extractTokens(query);
  const sceneYears = extractYears(`${query} ${sceneContext}`);
  const candYears = extractYears(`${title} ${desc} ${cand.date || ""}`);
  const isHistoricalScene = sceneYears.some((y) => y < 1995) || /\b(world war|wwii|wwi|nazi|allied|blitz|pearl harbor|berlin|paris|cold war|19\d\d)\b/i.test(`${query} ${sceneContext}`);

  let score = 0;

  // 1. Keyword overlap (strong weight on title matches)
  let matchedCount = 0;
  const titleLower = title.toLowerCase();
  for (const tok of queryTokens) {
    if (tok.length <= 2 && !/^(ww|us|uk)$/.test(tok)) continue;
    const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(titleLower)) {
      score += 28;
      matchedCount++;
    } else if (re.test(haystack)) {
      score += 14;
      matchedCount++;
    }
  }
  // If query has meaningful tokens and NONE match, reject hard!
  if (queryTokens.length > 0 && matchedCount === 0) return -50;

  // 2. Historical year match / modern anachronism penalty
  if (isHistoricalScene && sceneYears.length > 0) {
    const exactYear = sceneYears.some((sy) => candYears.includes(sy));
    const eraMatch = sceneYears.some((sy) => candYears.some((cy) => Math.abs(cy - sy) <= 5));
    const hasOnlyModernYears = candYears.length > 0 && candYears.every((cy) => cy >= 2005);
    if (exactYear) score += 42;
    else if (eraMatch) score += 18;
    else if (hasOnlyModernYears && !HISTORICAL_BONUS_RE.test(haystack)) score -= 55;
  }

  // 3. Curated historical archive / photographic quality bonus
  if (HISTORICAL_BONUS_RE.test(haystack)) score += 16;
  if (/^image\/jpeg$/i.test(mime)) score += 8;
  if (Number(cand.width || 0) >= 800) score += 12;
  else if (Number(cand.width || 0) >= 500) score += 5;

  // Prefer landscape/square over extreme thin banners
  const w = Number(cand.width || 0);
  const h = Number(cand.height || 0);
  if (w > 0 && h > 0) {
    const ar = w / h;
    if (ar > 3.2 || ar < 0.35) score -= 40;
  }

  return score;
}

const AR_TO_EN_HINTS = [
  [/الحرب\s+العالمية\s+الثانية|حرب\s+عالمية\s+ثانية/i, "World War II"],
  [/الحرب\s+العالمية\s+الأولى|حرب\s+عالمية\s+أولى/i, "World War I"],
  [/بولندا/i, "Poland 1939 invasion"],
  [/بريطانيا/i, "Battle of Britain RAF"],
  [/بيرل\s+هاربر/i, "Pearl Harbor 1941"],
  [/باريس/i, "Liberation of Paris 1944"],
  [/برلين/i, "Berlin 1945"],
  [/ألمانيا|المانيا/i, "Germany"],
  [/نازي|هتلر/i, "Nazi Germany WWII"],
  [/الاستسلام/i, "German surrender 1945"],
  [/لندن/i, "London Blitz 1940"],
  [/مصر|القاهرة|الأهرامات|اهرامات/i, "Egypt history"],
  [/الفضاء|أبولو|القمر|كواكب|نجوم/i, "NASA Apollo space"],
  [/أينشتاين|النسبية|الفيزياء/i, "Albert Einstein"],
];

export function deriveFallbackQuery(sceneItem = {}, meta = {}) {
  const explicit = String(sceneItem.broll_query || sceneItem.media_query || "").trim();
  if (explicit) return explicit;
  const combined = [
    sceneItem.headline,
    sceneItem.narration,
    meta.title,
  ].filter(Boolean).join(" ");

  const hints = [];
  for (const [re, en] of AR_TO_EN_HINTS) {
    if (re.test(combined)) hints.push(en);
  }
  const yearMatch = /\b(1[89]\d{2}|20[0-2]\d)\b/.exec(combined);
  if (hints.length > 0) {
    const q = [...new Set(hints)].slice(0, 2).join(" ");
    return yearMatch && !q.includes(yearMatch[1]) ? `${q} ${yearMatch[1]}` : q;
  }

  const enWords = (combined.match(/[A-Za-z][A-Za-z0-9'-]{2,}/g) || [])
    .filter((w) => !EN_STOP.has(w.toLowerCase()));
  if (enWords.length > 0) {
    return [...new Set(enWords)].slice(0, 4).join(" ");
  }
  return "";
}

function simplifyQuery(query) {
  return String(query || "")
    .replace(/["'()]+/g, " ")
    .replace(/\b(archival|footage|stock|broll|video|clip|hd|4k|photo|image)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeName(str) {
  return String(str || "clip").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 48) || "clip";
}

function probeMedia(filePath) {
  try {
    const out = execFileSync("ffprobe", [
      "-v", "error", "-select_streams", "v:0",
      "-show_entries", "stream=width,height,codec_name:format=duration",
      "-of", "json", filePath
    ], { encoding: "utf8", timeout: 15000 });
    const data = JSON.parse(out);
    const st = data.streams && data.streams[0];
    if (!st || !st.width || !st.height) return null;
    return { width: Number(st.width), height: Number(st.height), duration: Number(data.format?.duration || 0), codec: st.codec_name || "" };
  } catch {
    return null;
  }
}

function extractPoster(videoPath, posterPath) {
  try {
    execFileSync("ffmpeg", ["-y", "-ss", "0.5", "-i", videoPath, "-frames:v", "1", "-q:v", "3", posterPath], { stdio: "ignore", timeout: 20000 });
    return fs.existsSync(posterPath) && fs.statSync(posterPath).size > 2048;
  } catch {
    return false;
  }
}

async function downloadFile(url, dest, maxBytes) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: controller.signal });
    if (!res.ok) return false;
    const cl = Number(res.headers.get("content-length") || 0);
    if (cl > 0 && cl > maxBytes) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 6144 || buf.length > maxBytes) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } finally {
    clearTimeout(timer);
  }
}

async function searchInternetArchive(query) {
  const cleanQ = simplifyQuery(query) || String(query || "").trim();
  if (!cleanQ) return [];
  const escaped = cleanQ.replace(/["\\]/g, " ");
  // No leading wildcards — they crash IA Elasticsearch backend!
  const q = encodeURIComponent(`("${escaped}" OR title:(${escaped})) AND mediatype:movies`);
  const url = `https://archive.org/advancedsearch.php?q=${q}&fl[]=identifier&fl[]=title&fl[]=description&fl[]=licenseurl&fl[]=collection&rows=8&output=json`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) return [];
  const data = await res.json();
  if (data?.error) return [];
  const docs = data?.response?.docs || [];
  const out = [];
  for (const d of docs) {
    const licRaw = String(d.licenseurl || "");
    const collections = Array.isArray(d.collection) ? d.collection.join(" ") : String(d.collection || "");
    const isPrelingerOrGov = /(prelinger|fedflix|usnationalarchives|nasa|publicdomain|open_source_movies|wwii|universal_newsreels)/i.test(collections + " " + String(d.identifier || ""));
    if (/nc|nd/i.test(licRaw)) continue;
    const isFree = licRaw ? isFreeLicense(licRaw) || /publicdomain|zero|creativecommons\.org\/licenses\/by\//i.test(licRaw) : isPrelingerOrGov;
    if (!isFree) continue;
    if (isJunkMediaCandidate(d.title || "", String(d.description || ""), "video/mp4", "")) continue;

    const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`, { headers: { "User-Agent": UA } }).catch(() => null);
    if (!metaRes || !metaRes.ok) continue;
    const meta = await metaRes.json();
    const metaLic = String(meta?.metadata?.licenseurl || licRaw || (isPrelingerOrGov ? "Public domain" : ""));
    if (/nc|nd/i.test(metaLic) || !metaLic) continue;

    const mp4 = (meta.files || []).find((f) => /\.mp4$/i.test(f.name || "") && Number(f.size || 0) > 50000 && Number(f.size || 0) <= 35 * 1024 * 1024);
    if (mp4) {
      out.push({
        id: "ia:" + d.identifier,
        kind: "video",
        source: "internet_archive",
        title: d.title || d.identifier,
        description: String(d.description || meta?.metadata?.description || "").slice(0, 400),
        categories: collections,
        mime: "video/mp4",
        date: String(meta?.metadata?.date || meta?.metadata?.year || ""),
        license: metaLic,
        page_url: `https://archive.org/details/${d.identifier}`,
        download_url: `https://archive.org/download/${d.identifier}/${encodeURIComponent(mp4.name)}`,
        max_bytes: 35 * 1024 * 1024,
      });
    }
  }
  return out;
}

async function searchWikimedia(query, preferVideo) {
  const cleanQ = simplifyQuery(query) || String(query || "").trim();
  if (!cleanQ) return [];
  const gsrsearch = preferVideo ? `${cleanQ} filetype:video` : cleanQ;
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrnamespace: "6", gsrlimit: "14",
    gsrsearch,
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", format: "json", origin: "*"
  });
  const res = await fetch("https://commons.wikimedia.org/w/api.php?" + params.toString(), { headers: { "User-Agent": UA } });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  const out = [];
  for (const p of pages) {
    const info = p.imageinfo && p.imageinfo[0];
    if (!info || !info.url) continue;
    const lic = info.extmetadata?.LicenseShortName?.value || info.extmetadata?.License?.value || "";
    if (!isFreeLicense(lic)) continue;
    const mime = String(info.mime || "");
    const isVid = /^video\//.test(mime);
    const isImg = /^image\/(jpeg|png|webp)$/.test(mime);
    if (!isVid && !isImg) continue;
    if (isImg && (Number(info.width || 0) < 500 || Number(info.size || 0) > 16 * 1024 * 1024)) continue;
    if (isVid && Number(info.size || 0) > 35 * 1024 * 1024) continue;
    const title = String(p.title || "").replace(/^File:/i, "");
    const desc = String(info.extmetadata?.ImageDescription?.value || "").replace(/<[^>]+>/g, " ").slice(0, 400);
    const cats = String(info.extmetadata?.Categories?.value || "").replace(/\|/g, " ");
    const date = String(info.extmetadata?.DateTimeOriginal?.value || "").replace(/<[^>]+>/g, " ");
    out.push({
      id: "wm:" + (p.pageid || info.url),
      kind: isVid ? "video" : "image",
      source: "wikimedia_commons",
      title,
      description: desc,
      categories: cats,
      date,
      mime,
      width: Number(info.width || 0),
      height: Number(info.height || 0),
      license: lic,
      page_url: info.descriptionurl || info.url,
      download_url: info.url,
      max_bytes: isVid ? 35 * 1024 * 1024 : 16 * 1024 * 1024,
    });
  }
  return out;
}

async function searchOptionalStock(query) {
  const out = [];
  const pexelsKey = process.env.PEXELS_API_KEY;
  if (pexelsKey) {
    const res = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=3`, { headers: { Authorization: pexelsKey } }).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      for (const v of (data.videos || [])) {
        const f = (v.video_files || []).find((x) => x.file_type === "video/mp4" && Number(x.width || 0) >= 640);
        if (f && f.link) out.push({ id: "px:" + v.id, kind: "video", source: "pexels", title: query, mime: "video/mp4", width: Number(f.width || 0), height: Number(f.height || 0), license: "Pexels License", page_url: v.url || "", download_url: f.link, max_bytes: 35 * 1024 * 1024 });
      }
    }
  }
  const pixabayKey = process.env.PIXABAY_API_KEY;
  if (pixabayKey) {
    const res = await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(pixabayKey)}&q=${encodeURIComponent(query)}&per_page=3`).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      for (const v of (data.hits || [])) {
        const u = v.videos?.medium?.url || v.videos?.small?.url;
        if (u) out.push({ id: "pb:" + v.id, kind: "video", source: "pixabay", title: query, mime: "video/mp4", license: "Pixabay Content License", page_url: v.pageURL || "", download_url: u, max_bytes: 35 * 1024 * 1024 });
      }
    }
  }
  return out;
}

export async function fetchMediaForScenes(scene, tmpDir, options = {}) {
  const archCfg = scene?.meta?.archive_resources || options.archive_resources || {};
  const archEnabled = archCfg.enabled !== undefined ? Boolean(archCfg.enabled) : (options.enabled !== false);
  const allowPhotos = archCfg.include_photos !== undefined ? Boolean(archCfg.include_photos) : true;
  const allowVideos = archCfg.include_videos !== undefined ? Boolean(archCfg.include_videos) : true;

  if (!archEnabled || (!allowPhotos && !allowVideos) || !scene || !Array.isArray(scene.scenes)) {
    console.log(`[media-fetch] Archive resources disabled (enabled=${archEnabled}, photos=${allowPhotos}, videos=${allowVideos})`);
    return { matched: 0, updatedScene: scene, attributionsPath: null };
  }
  fs.mkdirSync(tmpDir, { recursive: true });
  const eraInfo = extractTopicEraAnchor(scene);
  if (eraInfo.anchor) console.log(`[media-fetch] Global era anchor: "${eraInfo.anchor}" (historical=${eraInfo.isHistorical}, range=${eraInfo.minYear}-${eraInfo.maxYear})`);
  const usedIds = new Set();
  const attributions = [];
  let matched = 0;

  for (let i = 0; i < scene.scenes.length; i++) {
    const s = scene.scenes[i];
    const mType = String(s.media_type || "auto").toLowerCase();
    let query = deriveFallbackQuery(s, scene.meta || {});
    if (mType === "none" || !query) {
      console.log(`[media-fetch] scene ${i + 1} skipped (type=${mType}, empty query)`);
      continue;
    }
    const sceneEraMode = String(s.director?.era_mode || (eraInfo.isHistorical ? "historical" : "timeless"));
    const sceneAnchor = String(s.director?.era_query_anchor || (sceneEraMode === "historical" ? eraInfo.anchor : "")).trim();
    const effectiveEraInfo = {
      ...eraInfo,
      era_mode: sceneEraMode,
      isHistorical: sceneEraMode === "historical",
      anchor: sceneAnchor,
    };
    if (sceneEraMode === "historical" && sceneAnchor && !query.toLowerCase().includes(sceneAnchor.toLowerCase()) && !/\b(19[1-4]\d|wwi|wwii|world war)\b/i.test(query)) {
      query = `${query} ${sceneAnchor}`.trim();
    }
    s.broll_query = query;

    let candidates = [];
    const wantVideo = allowVideos && (mType === "video" || mType === "auto");
    const wantPhoto = allowPhotos && (mType === "image" || mType === "auto");
    if (wantVideo) {
      candidates.push(...(await searchOptionalStock(query).catch(() => [])));
      candidates.push(...(await searchInternetArchive(query).catch(() => [])));
      candidates.push(...(await searchWikimedia(query, true).catch(() => [])));
    }
    if (wantPhoto) {
      candidates.push(...(await searchWikimedia(query, false).catch(() => [])));
    }

    const sceneContext = `${s.headline || ""} ${s.narration || ""} ${scene.meta?.title || ""} ${eraInfo.anchor}`;
    const ranked = candidates
      .filter((c) => !usedIds.has(c.id))
      .map((c) => ({ ...c, _score: scoreCandidate(c, query, sceneContext, effectiveEraInfo) }))
      .filter((c) => c._score >= MIN_RELEVANCE_SCORE)
      .sort((a, b) => b._score - a._score);

    console.log(`[media-fetch] scene ${i + 1} query=${JSON.stringify(query)} raw=${candidates.length} qualified=${ranked.length}${ranked[0] ? ` top="${ranked[0].title}" (score=${ranked[0]._score})` : " -> procedural motion graphic fallback"}`);

    let picked = null;
    for (const cand of ranked.slice(0, 4)) {
      const ext = cand.kind === "video" ? ".mp4" : (path.extname(new URL(cand.download_url).pathname) || ".jpg");
      const dest = path.join(tmpDir, `s${String(i + 1).padStart(2, "0")}_${safeName(query)}${ext}`);
      let ok = false;
      try {
        ok = await downloadFile(cand.download_url, dest, cand.max_bytes);
      } catch {
        ok = false;
      }
      if (!ok) continue;

      const info = probeMedia(dest);
      if (!info || info.width < 450 || info.height < 320) {
        try { fs.unlinkSync(dest); } catch {}
        continue;
      }

      let posterPath = dest;
      if (cand.kind === "video") {
        const pOut = dest.replace(/\.[^.]+$/, ".jpg");
        if (extractPoster(dest, pOut)) posterPath = pOut;
      }

      const br = isAcceptableBrightness(posterPath);
      if (!br.ok) {
        console.warn(`[media-fetch] scene ${i + 1} rejected "${cand.title}" -> ${br.reason}`);
        try { fs.unlinkSync(dest); } catch {}
        if (posterPath !== dest) { try { fs.unlinkSync(posterPath); } catch {} }
        continue;
      }

      picked = { cand, dest, posterPath, info, luma: br.luma };
      break;
    }

    if (!picked) continue;

    usedIds.add(picked.cand.id);
    s.media_asset = {
      source: picked.cand.source,
      kind: picked.cand.kind,
      title: picked.cand.title,
      license: picked.cand.license,
      relevance_score: picked.cand._score,
      page_url: picked.cand.page_url,
      local_path: path.resolve(picked.dest),
      poster_path: path.resolve(picked.posterPath),
      width: picked.info.width,
      height: picked.info.height,
      duration: picked.info.duration,
      brightness_luma: picked.luma,
    };
    attributions.push({
      scene_index: i + 1,
      query,
      source: picked.cand.source,
      title: picked.cand.title,
      license: picked.cand.license,
      relevance_score: picked.cand._score,
      url: picked.cand.page_url,
    });
    matched++;
  }

  const attrPath = path.join(tmpDir, "attributions.json");
  fs.writeFileSync(attrPath, JSON.stringify({ generated_at: new Date().toISOString(), items: attributions }, null, 2), "utf8");
  return { matched, updatedScene: scene, attributionsPath: attrPath };
}
