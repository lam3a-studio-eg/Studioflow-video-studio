/**
 * StudioFlow AI v5.1 - Zero-key copyright-free archival & stock media fetcher.
 * Sources:
 *   1. Internet Archive (archive.org) - public domain / CC0 / CC BY newsreels & movies
 *   2. Wikimedia Commons (commons.wikimedia.org) - strict free license filter
 *   3. Optional Pexels / Pixabay APIs ONLY when env vars PEXELS_API_KEY / PIXABAY_API_KEY are set
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const UA = "StudioFlowAI/5.1 (educational video renderer; free-license media fetcher)";
const ALLOWED_RE = /(public\s*domain|\bpd[-_\s]|\bcc0\b|\bcc\s*by(?:[-\s]sa)?\s*\d|\bcreative\s*commons\s*zero)/i;
const REJECT_RE = /(\bnc\b|non[-\s]?commercial|\bnd\b|no[-\s]?deriv|fair\s*use|all\s*rights\s*reserved|copyrighted)/i;

export function isFreeLicense(label = "") {
  const s = String(label || "").trim();
  if (!s || REJECT_RE.test(s)) return false;
  return ALLOWED_RE.test(s);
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
  const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  if (!res.ok) return false;
  const cl = Number(res.headers.get("content-length") || 0);
  if (cl > 0 && cl > maxBytes) return false;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4096 || buf.length > maxBytes) return false;
  fs.writeFileSync(dest, buf);
  return true;
}

const AR_TO_EN_HINTS = [
  [/الحرب\s+العالمية\s+الثانية|حرب\s+عالمية\s+ثانية/i, "World War II"],
  [/الحرب\s+العالمية\s+الأولى|حرب\s+عالمية\s+أولى/i, "World War I"],
  [/برلين/i, "Berlin"],
  [/ألمانيا|المانيا/i, "Germany"],
  [/نازي|هتلر/i, "Nazi Germany 1945"],
  [/باريس/i, "Paris history"],
  [/لندن/i, "London history"],
  [/مصر|القاهرة|الأهرامات|اهرامات/i, "Egypt history"],
  [/الفضاء|أبولو|القمر|كواكب|نجوم/i, "NASA space archive"],
  [/أينشتاين|النسبية|الفيزياء/i, "Albert Einstein"],
  [/الإنترنت|تكنولوجيا|ذكاء\s+اصطناعي|كمبيوتر/i, "technology computer history"],
  [/اقتصاد|بنك|عملة|تضخم/i, "stock market finance history"],
  [/طب|مستشفى|دواء|فيروس/i, "medicine laboratory history"],
];

const EN_STOP = new Set(["the","and","for","with","from","that","this","into","over","about","your","our","was","were","are","not","but","has","have","archival","footage","video","image","photo","clip","scene","stock"]);

export function deriveFallbackQuery(sceneItem = {}, meta = {}) {
  const explicit = String(sceneItem.broll_query || sceneItem.media_query || "").trim();
  if (explicit) return explicit;
  const combined = [
    sceneItem.headline,
    sceneItem.narration,
    sceneItem.on_screen,
    meta.title,
  ].filter(Boolean).join(" ");

  // Extract Arabic topic hints first
  const hints = [];
  for (const [re, en] of AR_TO_EN_HINTS) {
    if (re.test(combined)) hints.push(en);
  }
  const yearMatch = /\b(1[89]\d{2}|20[0-2]\d)\b/.exec(combined);
  if (hints.length > 0) {
    const q = [...new Set(hints)].slice(0, 2).join(" ");
    return yearMatch && !q.includes(yearMatch[1]) ? `${q} ${yearMatch[1]}` : q;
  }

  // Fallback to clean English keywords if present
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
    .replace(/\b(archival|footage|stock|broll|video|clip|hd|4k)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function searchInternetArchive(query) {
  const cleanQ = simplifyQuery(query) || String(query || "").trim();
  if (!cleanQ) return [];
  // NOTE: Leading wildcards (e.g. licenseurl:*publicdomain*) crash IA Elasticsearch!
  // Query cleanly by mediatype:movies and verify free license client-side.
  const escaped = cleanQ.replace(/["\\]/g, " ");
  const q = encodeURIComponent(`("${escaped}" OR title:(${escaped})) AND mediatype:movies`);
  const url = `https://archive.org/advancedsearch.php?q=${q}&fl[]=identifier&fl[]=title&fl[]=licenseurl&fl[]=collection&rows=8&output=json`;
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

    const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`, { headers: { "User-Agent": UA } }).catch(() => null);
    if (!metaRes || !metaRes.ok) continue;
    const meta = await metaRes.json();
    const metaLic = String(meta?.metadata?.licenseurl || licRaw || (isPrelingerOrGov ? "Public domain" : ""));
    if (/nc|nd/i.test(metaLic)) continue;
    if (!metaLic) continue;

    const mp4 = (meta.files || []).find((f) => /\.mp4$/i.test(f.name || "") && Number(f.size || 0) > 50000 && Number(f.size || 0) <= 45 * 1024 * 1024);
    if (mp4) {
      out.push({
        id: "ia:" + d.identifier,
        kind: "video",
        source: "internet_archive",
        title: d.title || d.identifier,
        license: metaLic,
        page_url: `https://archive.org/details/${d.identifier}`,
        download_url: `https://archive.org/download/${d.identifier}/${encodeURIComponent(mp4.name)}`,
        max_bytes: 45 * 1024 * 1024
      });
    }
  }
  return out;
}

async function searchWikimedia(query, preferVideo) {
  const cleanQ = simplifyQuery(query) || String(query || "").trim();
  if (!cleanQ) return [];
  // Do NOT force filetype:bitmap unconditionally — CirrusSearch drops valid matches (e.g. "Berlin 1945")
  const gsrsearch = preferVideo ? `${cleanQ} filetype:video` : cleanQ;
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrnamespace: "6", gsrlimit: "10",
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
    if (isImg && (Number(info.width || 0) < 500 || Number(info.size || 0) > 18 * 1024 * 1024)) continue;
    if (isVid && Number(info.size || 0) > 45 * 1024 * 1024) continue;
    out.push({
      id: "wm:" + (p.pageid || info.url),
      kind: isVid ? "video" : "image",
      source: "wikimedia_commons",
      title: String(p.title || "").replace(/^File:/i, ""),
      license: lic,
      page_url: info.descriptionurl || info.url,
      download_url: info.url,
      max_bytes: isVid ? 45 * 1024 * 1024 : 18 * 1024 * 1024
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
        if (f && f.link) out.push({ id: "px:" + v.id, kind: "video", source: "pexels", title: query, license: "Pexels License", page_url: v.url || "", download_url: f.link, max_bytes: 40 * 1024 * 1024 });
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
        if (u) out.push({ id: "pb:" + v.id, kind: "video", source: "pixabay", title: query, license: "Pixabay Content License", page_url: v.pageURL || "", download_url: u, max_bytes: 40 * 1024 * 1024 });
      }
    }
  }
  return out;
}

export async function fetchMediaForScenes(scene, tmpDir, options = {}) {
  if (options.enabled === false || !scene || !Array.isArray(scene.scenes)) {
    return { matched: 0, updatedScene: scene, attributionsPath: null };
  }
  fs.mkdirSync(tmpDir, { recursive: true });
  const usedIds = new Set();
  const attributions = [];
  let matched = 0;

  for (let i = 0; i < scene.scenes.length; i++) {
    const s = scene.scenes[i];
    const mType = String(s.media_type || "auto").toLowerCase();
    const query = deriveFallbackQuery(s, scene.meta || {});
    if (mType === "none" || !query) { console.log("[media-fetch] scene " + (i + 1) + " skipped (type=" + mType + ", empty query)"); continue; }
    if (!s.broll_query) s.broll_query = query;

    let candidates = [];
    const wantVideo = mType === "video" || mType === "auto";
    if (wantVideo) {
      candidates.push(...(await searchOptionalStock(query).catch(() => [])));
      candidates.push(...(await searchInternetArchive(query).catch(() => [])));
      candidates.push(...(await searchWikimedia(query, true).catch(() => [])));
    }
    if (mType === "image" || mType === "auto") {
      candidates.push(...(await searchWikimedia(query, false).catch(() => [])));
    }

    console.log("[media-fetch] scene " + (i + 1) + " query=" + JSON.stringify(query) + " candidates=" + candidates.length);
    const picked = candidates.find((c) => !usedIds.has(c.id));
    if (!picked) continue;

    const ext = picked.kind === "video" ? ".mp4" : (path.extname(new URL(picked.download_url).pathname) || ".jpg");
    const dest = path.join(tmpDir, `s${String(i + 1).padStart(2, "0")}_${safeName(query)}${ext}`);
    let ok = false;
    try {
      ok = await downloadFile(picked.download_url, dest, picked.max_bytes);
    } catch { ok = false; }
    if (!ok) continue;

    const info = probeMedia(dest);
    if (!info || info.width < 400 || info.height < 300) {
      try { fs.unlinkSync(dest); } catch {}
      continue;
    }

    let posterPath = dest;
    if (picked.kind === "video") {
      const pOut = dest.replace(/\.[^.]+$/, ".jpg");
      if (extractPoster(dest, pOut)) posterPath = pOut;
    }

    usedIds.add(picked.id);
    s.media_asset = {
      source: picked.source,
      kind: picked.kind,
      title: picked.title,
      license: picked.license,
      page_url: picked.page_url,
      local_path: path.resolve(dest),
      poster_path: path.resolve(posterPath),
      width: info.width,
      height: info.height,
      duration: info.duration
    };
    attributions.push({ scene_index: i + 1, query, source: picked.source, title: picked.title, license: picked.license, url: picked.page_url });
    matched++;
  }

  const attrPath = path.join(tmpDir, "attributions.json");
  fs.writeFileSync(attrPath, JSON.stringify({ generated_at: new Date().toISOString(), items: attributions }, null, 2), "utf8");
  return { matched, updatedScene: scene, attributionsPath: attrPath };
}
