/**
 * StudioFlow AI v9.3 — Unified Motion Engine (`renderer/unified-motion.js`)
 * Zero-build-step, zero-dependency, 100% deterministic `seek(t)` runtime unifying
 * architectural patterns from 3 open-source motion repositories:
 *
 *   1. `givemotion` layer — inspired by https://github.com/givemotion/givemotion (MIT License)
 *      Camera choreography, path draw-on, hand-drawn line boil, tapered ink,
 *      scene transitions, and live chart path helpers.
 *
 *   2. `charai` layer — inspired by https://github.com/riponcm/CharAI (Apache-2.0 License)
 *      Articulated 2D character poses, analytic 2-bone IK, secondary spring physics,
 *      deterministic lip-sync mouth envelope, and 2-character contact solver.
 *
 *   3. `vanta_fx` layer — lightweight browser-safe motion recipes inspired by
 *      https://github.com/itsjwill/vanta (src/integrations/motion-graphics.ts & transitions.ts)
 *      NO React, NO Remotion, NO Wan 2.2/ComfyUI/MuseTalk GPU dependencies!
 *      Pure deterministic spring pops, staggered choreography, particle bursts,
 *      ambient parallax motes, and BPM-locked audio-reactive pulses.
 *
 * Works identically as a classic browser `<script src="unified-motion.js">` AND as an ES module.
 */
(function (global) {
  "use strict";

  const ENGINE_VERSION = "9.4.0-stickman-chars-p1";

  // Deterministic Mulberry32-style hash PRNG (never Math.random()!)
  function hash01(seed) {
    let x = (Math.floor(seed * 2654435761) >>> 0) || 1;
    x ^= x >>> 16;
    x = Math.imul(x, 0x45d9f3b) >>> 0;
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  function clamp01(x) {
    return x < 0 ? 0 : x > 1 ? 1 : x;
  }

  // ── LAYER 1: GIVEMOTION (Camera, Easing, Line Boil, Ink, Path, Transitions, Charts) ──
  const ease = {
    linear: (x) => clamp01(x),
    inOutCubic: (x) => {
      const t = clamp01(x);
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    },
    outBack: (x) => {
      const t = clamp01(x);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outExpo: (x) => {
      const t = clamp01(x);
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    },
    inOutQuart: (x) => {
      const t = clamp01(x);
      return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    },
    springDamped: (x, stiffness = 180, damping = 14) => {
      const t = Math.max(0, x);
      const omega = Math.sqrt(stiffness);
      const zeta = damping / (2 * omega);
      if (zeta < 1) {
        const wd = omega * Math.sqrt(1 - zeta * zeta);
        return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
      }
      return 1 - Math.exp(-omega * t) * (1 + omega * t);
    },
  };

  function cameraTransform(t, dur, opts = {}) {
    const safeDur = Math.max(0.5, Number(dur) || 5);
    const p = ease.inOutCubic(t / safeDur);
    const shot = String(opts.shot || "MS").toUpperCase();
    const w = Number(opts.width) || 540;
    const h = Number(opts.height) || 960;
    const subtle = opts.subtle !== false;
    let z0 = 1.0, z1 = 1.035, dx = 0, dy = 0;

    if (shot === "WS") { z0 = 1.045; z1 = 1.0; dy = (p - 0.5) * (subtle ? 6 : 14); }
    else if (shot === "CU") { z0 = 1.0; z1 = 1.06; dx = (p - 0.5) * -8; }
    else if (shot === "ECU") { z0 = 1.02; z1 = 1.075; dy = Math.sin(t * 2.2) * 3; }
    else { z0 = 1.0; z1 = 1.035; dx = Math.sin(p * Math.PI) * 5; }

    const scale = z0 + (z1 - z0) * p;
    return {
      scale: Number(scale.toFixed(4)),
      dx: Number(dx.toFixed(2)),
      dy: Number(dy.toFixed(2)),
      css: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(4)})`,
      svg: `translate(${(w / 2 + dx).toFixed(2)} ${(h / 2 + dy).toFixed(2)}) scale(${scale.toFixed(4)}) translate(${(-w / 2).toFixed(2)} ${(-h / 2).toFixed(2)})`,
    };
  }

  function lineBoil(t, seed = 1, boilFps = 8, amp = 1.6) {
    const step = Math.floor(Math.max(0, t) * boilFps);
    const rx = (hash01(step * 17.3 + seed * 3.1) - 0.5) * 2 * amp;
    const ry = (hash01(step * 31.7 + seed * 5.9) - 0.5) * 2 * amp;
    return { x: Number(rx.toFixed(2)), y: Number(ry.toFixed(2)) };
  }

  function taperedStrokeWidth(progress, baseW = 6) {
    const p = clamp01(progress);
    const taper = Math.sin(p * Math.PI);
    return Number(Math.max(1.2, baseW * (0.35 + 0.65 * taper)).toFixed(2));
  }

  function pathDrawOffset(length, t, start = 0, dur = 1.4) {
    const p = ease.inOutCubic((t - start) / Math.max(0.15, dur));
    return Number((length * (1 - p)).toFixed(2));
  }

  function transitionMask(type, p) {
    const e = ease.inOutCubic(p);
    switch (String(type || "fade").toLowerCase()) {
      case "wipe-left": return { clipPath: `inset(0 ${((1 - e) * 100).toFixed(1)}% 0 0)` };
      case "wipe-up": return { clipPath: `inset(${((1 - e) * 100).toFixed(1)}% 0 0 0)` };
      case "iris": return { clipPath: `circle(${(e * 125).toFixed(1)}% at 50% 50%)` };
      case "zoom-push": return { transform: `scale(${(0.92 + 0.08 * e).toFixed(3)})`, opacity: e.toFixed(3) };
      case "slide-up": return { transform: `translateY(${((1 - e) * 36).toFixed(1)}px)`, opacity: e.toFixed(3) };
      default: return { opacity: e.toFixed(3) };
    }
  }

  function sparklinePoints(values = [], x = 0, y = 0, w = 240, h = 80, p = 1) {
    if (!Array.isArray(values) || values.length < 2) return "";
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const span = Math.max(1e-6, maxV - minV);
    const visible = Math.max(2, Math.ceil(values.length * clamp01(p)));
    return values
      .slice(0, visible)
      .map((v, i) => {
        const px = x + (i / (values.length - 1)) * w;
        const py = y + h - ((v - minV) / span) * h;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(" ");
  }

  // ── LAYER 2: CHARAI (2-Bone IK, Character Poses, Spring Hair/Cloth, Lip Sync, 2-Char Contact) ──
  function solveTwoBoneIK(rx, ry, tx, ty, l1, l2, bendDir = 1) {
    const dx = tx - rx;
    const dy = ty - ry;
    const maxD = Math.max(0.001, l1 + l2 - 0.01);
    const minD = Math.max(0.001, Math.abs(l1 - l2) + 0.01);
    const d = Math.min(maxD, Math.max(minD, Math.hypot(dx, dy)));
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const bx = rx + (a * dx) / d;
    const by = ry + (a * dy) / d;
    const ex = bx + bendDir * ((-dy * h) / d);
    const ey = by + bendDir * ((dx * h) / d);
    return {
      root: { x: rx, y: ry },
      joint: { x: Number(ex.toFixed(2)), y: Number(ey.toFixed(2)) },
      end: { x: Number((rx + (dx * d) / Math.max(0.001, Math.hypot(dx, dy))).toFixed(2)), y: Number((ry + (dy * d) / Math.max(0.001, Math.hypot(dx, dy))).toFixed(2)) },
    };
  }

  function lipSyncEnvelope(t, words = [], baseOpen = 0.06) {
    if (Array.isArray(words) && words.length > 0) {
      const hit = words.find((w) => t >= Number(w.start) && t <= Number(w.end));
      if (hit) {
        const wDur = Math.max(0.08, Number(hit.end) - Number(hit.start));
        const lp = (t - Number(hit.start)) / wDur;
        return Number((baseOpen + 0.85 * Math.sin(lp * Math.PI) * (0.7 + 0.3 * Math.abs(Math.cos(lp * Math.PI * 2)))).toFixed(3));
      }
      return baseOpen;
    }
    // Rhythmic syllable approximation when live word timestamps aren't attached
    const syl = Math.max(0, Math.sin(t * 14.5)) * (0.55 + 0.45 * Math.sin(t * 3.1));
    return Number((baseOpen + 0.72 * syl).toFixed(3));
  }

  function springChain(t, amp = 8, freq = 3.2, seed = 1) {
    const wave = Math.sin(t * freq + seed * 1.37) * Math.exp(-0.08 * (t % 3.5));
    return Number((wave * amp).toFixed(2));
  }

  function characterPose({ action = "idle", t = 0, dur = 5, mood = "neutral", lipOpen = 0.08 } = {}) {
    const act = String(action || "idle").toLowerCase();
    const bob = Math.sin(t * (act === "walk" || act === "pull" ? 6.2 : 2.6)) * (act === "sleep" ? 1.8 : 5);
    const lean = act === "pull" ? -16 : act === "walk" ? 7 : act === "shock" ? -8 : 0;
    const armWave = Math.sin(t * 5.2) * (act === "celebrate" || act === "explain" ? 16 : 5);
    return {
      action: act,
      mood,
      bob: Number(bob.toFixed(2)),
      lean,
      armWave: Number(armWave.toFixed(2)),
      mouthOpen: Number(clamp01(lipOpen).toFixed(3)),
      stride: Number((Math.sin(t * 6.2) * (act === "walk" || act === "pull" ? 22 : 0)).toFixed(2)),
      progress: Number(clamp01(t / Math.max(0.5, dur)).toFixed(3)),
    };
  }

  function twoCharacterContact(aX, bX, action = "handshake", t = 0) {
    const midX = (aX + bX) / 2;
    const wobble = Math.sin(t * 6.8) * (action === "handshake" ? 6 : action === "highfive" ? 10 : 3);
    return { x: Number(midX.toFixed(2)), dy: Number(wobble.toFixed(2)), contact: Math.abs(bX - aX) < 220 };
  }

  // ── LAYER 3: VANTA_FX (Browser-Safe Spring Pops, Stagger, Particle Bursts, Audio Pulse) ──
  function staggerDelay(index, total = 1, step = 0.08, mode = "linear") {
    if (mode === "center") {
      const mid = (total - 1) / 2;
      return Number((Math.abs(index - mid) * step).toFixed(3));
    }
    return Number((Math.max(0, index) * step).toFixed(3));
  }

  function springPop(t, delay = 0, stiffness = 220, damping = 16) {
    if (t <= delay) return 0;
    return Number(Math.max(0, ease.springDamped(t - delay, stiffness, damping)).toFixed(4));
  }

  function audioReactivePulse(t, bpm = 100, intensity = 0.12) {
    const hz = Math.max(40, Number(bpm) || 100) / 60;
    const beat = (t * hz) % 1;
    const kick = Math.pow(Math.max(0, 1 - beat * 2.6), 2);
    return Number((1 + kick * intensity).toFixed(4));
  }

  function renderParticleBurstSvg({ count = 12, cx = 270, cy = 480, t = 0, startT = 0, dur = 1.6, radius = 90, palette = ["#fde047", "#fb923c", "#38bdf8"], seed = 7 } = {}) {
    const lt = t - startT;
    if (lt < 0) return "";
    const cycleT = lt % Math.max(0.4, dur);
    const p = ease.outExpo(cycleT / Math.max(0.4, dur));
    const opacity = Math.max(0, 1 - cycleT / Math.max(0.4, dur));
    let out = "";
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (hash01(seed + i * 3.1) - 0.5) * 0.35;
      const dist = radius * (0.45 + 0.55 * hash01(seed + i * 7.7)) * p;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const r = Math.max(1.5, (5.5 - 3.5 * p) * (0.7 + 0.5 * hash01(seed + i * 11.3)));
      const col = palette[i % palette.length];
      out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" opacity="${(opacity * 0.92).toFixed(2)}"/>`;
    }
    return out;
  }

  function renderAmbientParticlesSvg({ count = 14, w = 540, h = 960, t = 0, speed = 1, color = "#fef08a", seed = 42 } = {}) {
    let out = "";
    for (let i = 0; i < count; i++) {
      const bx = hash01(seed + i * 13.7) * w;
      const by = hash01(seed + i * 29.1) * h;
      const dx = Math.sin(t * 0.65 * speed + i * 1.9) * 18;
      const dy = Math.cos(t * 0.85 * speed + i * 1.3) * 14;
      const r = 1.6 + hash01(seed + i * 5.3) * 2.8;
      const op = 0.18 + 0.38 * (0.5 + 0.5 * Math.sin(t * 1.8 * speed + i * 2.3));
      out += `<circle cx="${(bx + dx).toFixed(1)}" cy="${(by + dy).toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
    }
    return out;
  }

  // Dynamic engine-layer selection helper (mirrors director.js)
  function selectEngineLayers(styleId = "stickman", meta = {}) {
    const st = String(styleId || "").toLowerCase();
    const layers = ["givemotion"];
    if (["stickman", "stickman-2d", "whiteboard", "dark-comedy", "comedy-duo", "podcast-studio", "debate-clash"].includes(st)) {
      layers.push("charai");
    }
    if (!meta.minimal_fx) {
      layers.push("vanta_fx");
    }
    return layers;
  }


  // ── v9.4 ROLE-DRESSED VOLUMETRIC 2D CHARACTER SYSTEM (Layer 2 / CharAI upgrade) ──
  const ROLE_KEYWORDS = [
    ["doctor", /(دكتور|طبيب|عيادة|مستشفى|مريض|علاج|صحة|دواء|سماعة|doctor|clinic|patient|hospital|medical)/i],
    ["lawyer", /(محامي|قاضي|محكمة|قانون|حقوق|دعوى|حكم|عدالة|lawyer|judge|court|law|legal)/i],
    ["scientist", /(عالم|مختبر|كيمياء|تجربة|معمل|جلوكوز|دوبامين|كورتيزول|ذرة|scientist|lab|chemistry|experiment)/i],
    ["engineer", /(مهندس|بناء|كوبري|جسر|خوذة|تصميم هندسي|معمار|إنشاء|engineer|bridge|construct|architect)/i],
    ["astronaut", /(رائد فضاء|ثقب أسود|فضاء|مجرة|كوكب|قمر|صاروخ|مدار|astronaut|space|black hole|orbit|rocket)/i],
    ["ancient_egyptian", /(فرعوني|فرعون|أهرامات|هرم|مصر القديمة|الجيزة|مصري قديم|تاريخ|بردي|pharaoh|pyramid|giza|ancient egypt)/i],
    ["chef", /(شيف|طباخ|مطبخ|وصفة|أكلة|طبخ|طعام|مطعم|مقلاة|chef|cook|kitchen|recipe|food)/i],
    ["teacher", /(أستاذ|مدرس|معلم|فصل|سبورة|رياضيات|درس|تعليم|شرح|teacher|professor|classroom|math|chalkboard)/i],
    ["business", /(بيزنس|شركة|مشروع|مبيعات|أرباح|استثمار|ميزانية|ريادة|عرض|business|startup|pitch|finance|ceo|profit)/i],
    ["student", /(طالب|امتحان|مذاكرة|جامعة|مدرسة|واجب|كتب|كراسة|student|exam|study|homework|school|college)/i],
    ["detective", /(محقق|بوليس|جريمة|دليل|لغز|تحقيق|عدسة|غموض|detective|mystery|clue|investigat|police)/i],
  ];

  function inferCharacterRole(text = "", fallback = "casual") {
    const src = String(text || "");
    for (const [role, re] of ROLE_KEYWORDS) {
      if (re.test(src)) return role;
    }
    return fallback;
  }

  const ROLE_PALETTES = {
    doctor:           { skin: "#f4cfa8", hair: "#2b211a", torso: "#f8fafc", inner: "#0d9488", pants: "#0f766e", shoe: "#1e293b", accent: "#0d9488", rim: "#e2e8f0" },
    lawyer:           { skin: "#edc296", hair: "#1f1b18", torso: "#18181b", inner: "#f8fafc", pants: "#09090b", shoe: "#111827", accent: "#b91c1c", rim: "#52525b" },
    scientist:        { skin: "#f2cba5", hair: "#475569", torso: "#f8fafc", inner: "#7c3aed", pants: "#334155", shoe: "#1e293b", accent: "#22d3ee", rim: "#cbd5e1" },
    engineer:         { skin: "#e7b98b", hair: "#2d1f16", torso: "#f97316", inner: "#1e3a8a", pants: "#1e3a8a", shoe: "#78350f", accent: "#facc15", rim: "#fdba74" },
    astronaut:        { skin: "#f4cfa8", hair: "#27272a", torso: "#f1f5f9", inner: "#0284c7", pants: "#e2e8f0", shoe: "#475569", accent: "#38bdf8", rim: "#94a3b8" },
    ancient_egyptian: { skin: "#d9a06b", hair: "#0f172a", torso: "#f8fafc", inner: "#eab308", pants: "#fef3c7", shoe: "#92400e", accent: "#f59e0b", rim: "#fde68a" },
    chef:             { skin: "#f4cfa8", hair: "#3b2314", torso: "#ffffff", inner: "#dc2626", pants: "#1e293b", shoe: "#0f172a", accent: "#dc2626", rim: "#e2e8f0" },
    teacher:          { skin: "#e9bf93", hair: "#44403c", torso: "#1e3a5f", inner: "#fef3c7", pants: "#334155", shoe: "#451a03", accent: "#d97706", rim: "#93c5fd" },
    business:         { skin: "#edc296", hair: "#1e293b", torso: "#1e293b", inner: "#ffffff", pants: "#0f172a", shoe: "#09090b", accent: "#0ea5e9", rim: "#64748b" },
    student:          { skin: "#f4cfa8", hair: "#271c15", torso: "#9f1239", inner: "#fef3c7", pants: "#1d4ed8", shoe: "#f8fafc", accent: "#fb7185", rim: "#fda4af" },
    detective:        { skin: "#ecc398", hair: "#292524", torso: "#b48a5a", inner: "#f8fafc", pants: "#44403c", shoe: "#1c1917", accent: "#f59e0b", rim: "#d6b48c" },
    casual:           { skin: "#f2c9a0", hair: "#2d1f16", torso: "#2563eb", inner: "#dbeafe", pants: "#1e3a8a", shoe: "#f8fafc", accent: "#fb923c", rim: "#93c5fd" },
  };

  /**
   * Renders a volumetric, role-dressed, articulated 2D character as clean inline SVG.
   * Anchor (x, y) is the character's grounded feet midpoint!
   */
  function renderRoleCharacter(spec = {}, t = 0) {
    const role = ROLE_PALETTES[spec.role] ? spec.role : inferCharacterRole(spec.role || spec.text || "", "casual");
    const P = { ...ROLE_PALETTES[role], ...(spec.palette || {}) };
    const x = Number(spec.x ?? 270);
    const y = Number(spec.y ?? 800);
    const scale = Number(spec.scale ?? 1.0);
    const flip = spec.flip === true ? -1 : 1;
    const action = String(spec.action || "idle").toLowerCase();
    const mood = String(spec.mood || "neutral").toLowerCase();
    const lipOpen = Number.isFinite(Number(spec.lipOpen))
      ? clamp01(Number(spec.lipOpen))
      : (action === "talk" || action === "explain" || action === "celebrate" ? lipSyncEnvelope(t, spec.words || [], 0.14) : 0.04);

    // Subtle organic motion
    const breath = Math.sin(t * 2.5) * (action === "tired" ? 2.5 : 1.6);
    const bob = action === "walk"
      ? -Math.abs(Math.sin(t * 6.2)) * 9
      : action === "celebrate"
        ? -Math.abs(Math.sin(t * 5.8)) * 12
        : Math.sin(t * 2.4) * 3.2;
    const torsoLean = action === "tired" ? 11 : action === "pull" ? -14 : action === "walk" ? 5 : action === "shock" ? -7 : 0;
    const headTilt = action === "think" ? -8 : action === "tired" ? 12 : Math.sin(t * 1.9) * 3.2;
    const sqY = action === "celebrate" ? 1 + Math.sin(t * 11.6) * 0.025 : 1 + breath * 0.008;
    const sqX = 1 / Math.sqrt(sqY);
    const blink = ((t * 0.72 + (spec.seed || 0) * 0.37) % 3.6) > 3.44;

    // Legs (hip at y=-98, feet near y=0)
    const stride = action === "walk" ? Math.sin(t * 6.2) * 26 : action === "pull" ? 16 : 0;
    const kneeLiftL = action === "walk" ? Math.max(0, Math.cos(t * 6.2)) * 12 : 0;
    const kneeLiftR = action === "walk" ? Math.max(0, -Math.cos(t * 6.2)) * 12 : 0;
    const lFootX = -20 - stride, lFootY = -6 - kneeLiftL;
    const rFootX = 20 + stride, rFootY = -6 - kneeLiftR;
    const lKneeX = -20 - stride * 0.45, lKneeY = -52 - kneeLiftL * 0.4;
    const rKneeX = 20 + stride * 0.45, rKneeY = -52 - kneeLiftR * 0.4;

    // Arms (shoulders at y=-178, x=±31)
    const wave = Math.sin(t * 5.4) * 14;
    let lElbow = [-48, -138], lHand = [-44, -98];
    let rElbow = [50, -138], rHand = [46, -98];
    if (action === "point" || action === "explain") {
      rElbow = [62, -162]; rHand = [102, -184 + wave * 0.45];
      lElbow = [-50, -142]; lHand = [-42, -106];
    } else if (action === "talk") {
      rElbow = [58, -148]; rHand = [76, -128 + wave * 0.65];
      lElbow = [-54, -146]; lHand = [-66, -122 - wave * 0.4];
    } else if (action === "celebrate") {
      lElbow = [-56, -214]; lHand = [-66, -254 - Math.abs(wave) * 0.5];
      rElbow = [56, -214]; rHand = [66, -254 - Math.abs(wave) * 0.5];
    } else if (action === "think") {
      lElbow = [-44, -134]; lHand = [-10, -126];
      rElbow = [50, -158]; rHand = [22, -212];
    } else if (action === "facepalm") {
      rElbow = [48, -172]; rHand = [10, -230];
      lElbow = [-48, -140]; lHand = [-40, -102];
    } else if (action === "shock") {
      lElbow = [-64, -186]; lHand = [-58, -232];
      rElbow = [64, -186]; rHand = [58, -232];
    } else if (action === "tired") {
      lElbow = [-42, -132]; lHand = [-32, -88];
      rElbow = [46, -130]; rHand = [36, -86];
    } else if (action === "walk") {
      const aSw = Math.sin(t * 6.2) * 22;
      lElbow = [-44 + aSw * 0.5, -138]; lHand = [-40 + aSw, -104];
      rElbow = [44 - aSw * 0.5, -138]; rHand = [40 - aSw, -104];
    } else if (action === "hold") {
      rElbow = [56, -148]; rHand = [72, -156 + breath * 1.2];
      lElbow = [-46, -138]; lHand = [-38, -102];
    }

    // Mouth & Eyebrows
    const mouthY = -215;
    let mouthSvg = "";
    if (lipOpen > 0.22) {
      const mh = (6 + lipOpen * 12).toFixed(1);
      mouthSvg = `<ellipse cx="4" cy="${mouthY}" rx="10" ry="${mh}" fill="#7f1d1d" stroke="#1f2937" stroke-width="2.6"/>`;
    } else if (mood === "happy" || mood === "excited" || action === "celebrate") {
      mouthSvg = `<path d="M-10 ${mouthY - 2} Q4 ${mouthY + 12} 18 ${mouthY - 2}" fill="none" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>`;
    } else if (mood === "worried" || mood === "tired" || mood === "sad" || action === "tired") {
      mouthSvg = `<path d="M-9 ${mouthY + 6} Q4 ${mouthY - 4} 17 ${mouthY + 6}" fill="none" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>`;
    } else if (mood === "shocked" || action === "shock") {
      mouthSvg = `<ellipse cx="4" cy="${mouthY + 2}" rx="8" ry="10" fill="#7f1d1d" stroke="#1f2937" stroke-width="2.8"/>`;
    } else {
      mouthSvg = `<path d="M-7 ${mouthY + 2} Q4 ${mouthY + 7} 15 ${mouthY + 2}" fill="none" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/>`;
    }

    const browSvg = (mood === "angry" || mood === "focused")
      ? `<path d="M-18 -248 L-4 -242 M26 -248 L12 -242" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>`
      : (mood === "worried" || mood === "sad" || action === "tired")
        ? `<path d="M-18 -242 L-4 -248 M26 -242 L12 -248" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/>`
        : (mood === "shocked" || action === "shock")
          ? `<path d="M-18 -254 Q-10 -260 -2 -254 M10 -254 Q18 -260 26 -254" fill="none" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/>`
          : `<path d="M-16 -247 Q-9 -251 -2 -247 M10 -247 Q17 -251 24 -247" fill="none" stroke="#1f2937" stroke-width="2.8" stroke-linecap="round"/>`;

    const eyeSvg = blink
      ? `<path d="M-16 -232 L-2 -232 M10 -232 L24 -232" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>`
      : (action === "shock" || mood === "shocked")
        ? `<circle cx="-9" cy="-232" r="7.5" fill="#fff" stroke="#1f2937" stroke-width="2.6"/><circle cx="17" cy="-232" r="7.5" fill="#fff" stroke="#1f2937" stroke-width="2.6"/><circle cx="-8" cy="-232" r="3" fill="#111827"/><circle cx="18" cy="-232" r="3" fill="#111827"/>`
        : `<ellipse cx="-9" cy="-232" rx="4.2" ry="5.5" fill="#111827"/><ellipse cx="17" cy="-232" rx="4.2" ry="5.5" fill="#111827"/><circle cx="-7.5" cy="-234" r="1.5" fill="#fff"/><circle cx="18.5" cy="-234" r="1.5" fill="#fff"/>`;

    // Role-specific outfit details (torso sits x:-34..34, y:-186..-92)
    let torsoExtra = "";
    let headgear = "";
    let propSvg = "";
    let backGear = "";

    if (role === "doctor") {
      torsoExtra = `
        <path d="M-14 -186 L0 -150 L14 -186 Z" fill="${P.inner}"/>
        <line x1="0" y1="-150" x2="0" y2="-92" stroke="#94a3b8" stroke-width="2.5"/>
        <path d="M-20 -184 C-26 -140 -26 -122 0 -122 C26 -122 26 -140 20 -184" fill="none" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="0" cy="-120" r="7" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="12" y="-144" width="14" height="3.5" rx="1.5" fill="#0d9488"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]})">
        <rect x="-12" y="-32" width="28" height="38" rx="4" fill="#d97706" stroke="#1f2937" stroke-width="2.5"/>
        <rect x="-8" y="-26" width="20" height="28" rx="2" fill="#f8fafc"/>
        <line x1="-5" y1="-18" x2="9" y2="-18" stroke="#0d9488" stroke-width="2.5"/>
        <line x1="-5" y1="-11" x2="9" y2="-11" stroke="#94a3b8" stroke-width="2"/>
      </g>`;
    } else if (role === "lawyer") {
      torsoExtra = `
        <path d="M-14 -186 L0 -144 L14 -186 Z" fill="#f8fafc"/>
        <polygon points="-3,-178 3,-178 5,-138 0,-130 -5,-138" fill="${P.accent}"/>
        <path d="M-16 -184 L-4 -168 L-8 -160 L-22 -176 Z M16 -184 L4 -168 L8 -160 L22 -176 Z" fill="#f8fafc"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]}) rotate(-18)">
        <rect x="-3" y="-34" width="6" height="40" rx="2" fill="#92400e" stroke="#1c1917" stroke-width="2"/>
        <rect x="-16" y="-42" width="32" height="14" rx="4" fill="#78350f" stroke="#1c1917" stroke-width="2.5"/>
      </g>`;
    } else if (role === "scientist") {
      torsoExtra = `
        <path d="M-14 -186 L0 -150 L14 -186 Z" fill="${P.inner}"/>
        <line x1="0" y1="-150" x2="0" y2="-92" stroke="#94a3b8" stroke-width="2.5"/>
        <rect x="-24" y="-140" width="14" height="14" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.5"/>`;
      headgear = `
        <path d="M-38 -250 Q-30 -286 -10 -272 Q6 -296 24 -270 Q42 -284 40 -248 Z" fill="${P.hair}" stroke="#1f2937" stroke-width="2.5"/>
        <rect x="-26" y="-254" width="22" height="13" rx="6" fill="rgba(34,211,238,0.55)" stroke="#0f172a" stroke-width="3"/>
        <rect x="6" y="-254" width="22" height="13" rx="6" fill="rgba(34,211,238,0.55)" stroke="#0f172a" stroke-width="3"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]})">
        <path d="M-6 -32 L6 -32 L6 -18 L18 6 Q20 12 12 12 L-12 12 Q-20 12 -18 6 L-6 -18 Z" fill="#f8fafc" stroke="#1f2937" stroke-width="2.6"/>
        <path d="M-12 -2 L12 -2 L16 8 Q17 10 11 10 L-11 10 Q-17 10 -16 8 Z" fill="#22d3ee"/>
        <circle cx="0" cy="${(-20 - ((t * 24) % 16)).toFixed(1)}" r="3.5" fill="#a855f7"/>
      </g>`;
    } else if (role === "engineer") {
      torsoExtra = `
        <rect x="-34" y="-158" width="68" height="10" fill="#fef08a"/>
        <rect x="-34" y="-128" width="68" height="10" fill="#fef08a"/>
        <rect x="-36" y="-102" width="72" height="12" rx="3" fill="#451a03"/>
        <rect x="-8" y="-103" width="16" height="14" rx="2" fill="#facc15"/>`;
      headgear = `
        <path d="M-40 -248 C-40 -286 40 -286 40 -248 Z" fill="#facc15" stroke="#1f2937" stroke-width="3.5"/>
        <rect x="-46" y="-251" width="92" height="9" rx="4.5" fill="#eab308" stroke="#1f2937" stroke-width="2.8"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]}) rotate(-25)">
        <rect x="-4" y="-36" width="8" height="44" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="2.4"/>
        <path d="M-11 -42 A11 11 0 1 1 11 -42 L5 -36 L-5 -36 Z" fill="#cbd5e1" stroke="#1e293b" stroke-width="2.4"/>
      </g>`;
    } else if (role === "astronaut") {
      backGear = `<rect x="-48" y="-182" width="22" height="70" rx="8" fill="#cbd5e1" stroke="#1e293b" stroke-width="3.5"/>`;
      torsoExtra = `
        <rect x="-18" y="-164" width="36" height="28" rx="6" fill="#cbd5e1" stroke="#334155" stroke-width="2.5"/>
        <circle cx="-8" cy="-150" r="4" fill="#ef4444"/><circle cx="4" cy="-150" r="4" fill="#22c55e"/><circle cx="14" cy="-150" r="3" fill="#0ea5e9"/>
        <rect x="-34" y="-114" width="68" height="9" fill="#0284c7"/>`;
      headgear = `
        <circle cx="0" cy="-230" r="45" fill="rgba(226,232,240,0.42)" stroke="#475569" stroke-width="4.5"/>
        <ellipse cx="10" cy="-232" rx="22" ry="18" fill="rgba(14,165,233,0.45)" stroke="#0284c7" stroke-width="2.5"/>
        <path d="M-10 -244 Q2 -252 16 -246" fill="none" stroke="#fff" stroke-width="3" opacity="0.7" stroke-linecap="round"/>`;
    } else if (role === "ancient_egyptian") {
      torsoExtra = `
        <path d="M-36 -186 Q0 -148 36 -186 L28 -164 Q0 -132 -28 -164 Z" fill="#f59e0b" stroke="#78350f" stroke-width="2.5"/>
        <path d="M-32 -106 L32 -106 L38 -72 L-38 -72 Z" fill="#fef3c7" stroke="#92400e" stroke-width="2.5"/>
        <line x1="-10" y1="-106" x2="-12" y2="-72" stroke="#d97706" stroke-width="2"/>
        <line x1="10" y1="-106" x2="12" y2="-72" stroke="#d97706" stroke-width="2"/>`;
      headgear = `
        <path d="M-44 -218 L-34 -276 Q0 -290 34 -276 L44 -218 L30 -214 L26 -250 L-26 -250 L-30 -214 Z" fill="#1e3a8a" stroke="#0f172a" stroke-width="3"/>
        <path d="M-38 -244 L38 -244 M-36 -258 L36 -258 M-30 -270 L30 -270" stroke="#facc15" stroke-width="4.5"/>
        <circle cx="0" cy="-264" r="5" fill="#fbbf24"/>`;
    } else if (role === "chef") {
      torsoExtra = `
        <path d="M-12 -186 L0 -164 L12 -186 Z" fill="${P.accent}"/>
        <circle cx="-8" cy="-152" r="3" fill="#334155"/><circle cx="8" cy="-152" r="3" fill="#334155"/>
        <circle cx="-8" cy="-134" r="3" fill="#334155"/><circle cx="8" cy="-134" r="3" fill="#334155"/>
        <rect x="-32" y="-114" width="64" height="36" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>`;
      headgear = `
        <circle cx="-18" cy="-286" r="20" fill="#ffffff" stroke="#1e293b" stroke-width="3"/>
        <circle cx="0" cy="-296" r="22" fill="#ffffff" stroke="#1e293b" stroke-width="3"/>
        <circle cx="18" cy="-286" r="20" fill="#ffffff" stroke="#1e293b" stroke-width="3"/>
        <rect x="-32" y="-270" width="64" height="22" rx="4" fill="#ffffff" stroke="#1e293b" stroke-width="3"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]}) rotate(-20)">
        <rect x="-3" y="-44" width="6" height="48" rx="2" fill="#b45309" stroke="#451a03" stroke-width="2"/>
        <ellipse cx="0" cy="-48" rx="10" ry="13" fill="#d97706" stroke="#451a03" stroke-width="2.4"/>
      </g>`;
    } else if (role === "teacher") {
      torsoExtra = `
        <path d="M-14 -186 L0 -144 L14 -186 Z" fill="${P.inner}"/>
        <polygon points="-3,-178 3,-178 5,-144 0,-138 -5,-144" fill="${P.accent}"/>`;
      headgear = `
        <path d="M-36 -248 Q-12 -284 36 -250 L32 -242 Q-6 -262 -34 -240 Z" fill="${P.hair}"/>
        <circle cx="-9" cy="-232" r="10" fill="none" stroke="#1e293b" stroke-width="2.8"/>
        <circle cx="17" cy="-232" r="10" fill="none" stroke="#1e293b" stroke-width="2.8"/>
        <line x1="1" y1="-232" x2="7" y2="-232" stroke="#1e293b" stroke-width="2.8"/>`;
      propSvg = `<line x1="${rHand[0]}" y1="${rHand[1]}" x2="${rHand[0] + 62}" y2="${rHand[1] - 66}" stroke="#d97706" stroke-width="5" stroke-linecap="round"/>`;
    } else if (role === "business") {
      torsoExtra = `
        <path d="M-15 -186 L0 -138 L15 -186 Z" fill="#ffffff"/>
        <polygon points="-4,-180 4,-180 6,-132 0,-124 -6,-132" fill="${P.accent}"/>
        <path d="M-15 -186 L-4 -152 L-16 -144 L-28 -182 Z M15 -186 L4 -152 L16 -144 L28 -182 Z" fill="#0f172a"/>`;
      headgear = `<path d="M-36 -248 Q-8 -286 36 -252 Q26 -244 -34 -240 Z" fill="${P.hair}"/>`;
      propSvg = `<g transform="translate(${lHand[0]}, ${lHand[1]})">
        <rect x="-22" y="-2" width="44" height="30" rx="5" fill="#78350f" stroke="#1c1917" stroke-width="3"/>
        <path d="M-10 -2 L-10 -10 L10 -10 L10 -2" fill="none" stroke="#1c1917" stroke-width="3"/>
        <rect x="-4" y="10" width="8" height="6" rx="1.5" fill="#facc15"/>
      </g>`;
    } else if (role === "student") {
      backGear = `<rect x="-42" y="-178" width="18" height="66" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>`;
      torsoExtra = `
        <path d="M-24 -186 L-18 -114 M24 -186 L18 -114" stroke="#1e293b" stroke-width="5.5"/>
        <line x1="-8" y1="-178" x2="-8" y2="-154" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="8" y1="-178" x2="8" y2="-154" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="-22" y="-128" width="44" height="24" rx="10" fill="rgba(0,0,0,0.18)"/>`;
      headgear = `<path d="M-38 -244 L-26 -278 L-10 -264 L4 -284 L18 -264 L34 -274 L38 -244 Q0 -260 -38 -244 Z" fill="${P.hair}"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]}) rotate(-12)">
        <rect x="-14" y="-28" width="28" height="36" rx="3" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="-9" y="-22" width="18" height="6" rx="1" fill="#f8fafc"/>
      </g>`;
    } else if (role === "detective") {
      torsoExtra = `
        <path d="M-16 -186 L0 -146 L16 -186 Z" fill="${P.inner}"/>
        <path d="M-36 -118 L36 -118" stroke="#78532f" stroke-width="8"/>
        <rect x="-8" y="-124" width="16" height="12" rx="2" fill="#f59e0b"/>
        <path d="M-34 -102 L-38 -64 L38 -64 L34 -102 Z" fill="${P.torso}" stroke="#1f2937" stroke-width="3"/>`;
      headgear = `
        <path d="M-30 -250 L-22 -284 Q0 -276 22 -284 L30 -250 Z" fill="#57534e" stroke="#1c1917" stroke-width="3"/>
        <rect x="-30" y="-259" width="60" height="9" fill="#1c1917"/>
        <ellipse cx="0" cy="-249" rx="48" ry="8" fill="#44403c" stroke="#1c1917" stroke-width="2.8"/>`;
      propSvg = `<g transform="translate(${rHand[0]}, ${rHand[1]})">
        <line x1="0" y1="0" x2="18" y2="-22" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
        <circle cx="24" cy="-30" r="16" fill="rgba(186,230,253,0.55)" stroke="#1e293b" stroke-width="4.5"/>
        <path d="M16 -36 Q22 -42 30 -36" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.8"/>
      </g>`;
    } else {
      torsoExtra = `<path d="M-14 -186 Q0 -170 14 -186" fill="none" stroke="${P.inner}" stroke-width="5"/>`;
      headgear = `<path d="M-37 -242 Q-20 -284 18 -276 Q42 -268 37 -240 Q4 -258 -37 -242 Z" fill="${P.hair}"/>`;
    }

    const headColor = P.skin;
    return `<g data-role-char="${role}" transform="translate(${x.toFixed(1)}, ${(y + bob).toFixed(1)}) scale(${(scale * flip).toFixed(3)}, ${scale.toFixed(3)})">
      <!-- Grounded contact shadow -->
      <ellipse cx="0" cy="${(-bob + 4).toFixed(1)}" rx="44" ry="10" fill="rgba(0,0,0,0.28)"/>
      ${backGear}
      <!-- Legs (volumetric tapered strokes + real shoes) -->
      <path d="M-16 -96 L${lKneeX.toFixed(1)} ${lKneeY.toFixed(1)} L${lFootX.toFixed(1)} ${lFootY.toFixed(1)}" fill="none" stroke="${P.pants}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M16 -96 L${rKneeX.toFixed(1)} ${rKneeY.toFixed(1)} L${rFootX.toFixed(1)} ${rFootY.toFixed(1)}" fill="none" stroke="${P.pants}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="${(lFootX + 6).toFixed(1)}" cy="${(lFootY + 4).toFixed(1)}" rx="18" ry="9" fill="${P.shoe}" stroke="#0f172a" stroke-width="2.8"/>
      <ellipse cx="${(rFootX + 6).toFixed(1)}" cy="${(rFootY + 4).toFixed(1)}" rx="18" ry="9" fill="${P.shoe}" stroke="#0f172a" stroke-width="2.8"/>
      <!-- Torso & Arms with breathing + squash-and-stretch -->
      <g transform="rotate(${torsoLean} 0 -96) scale(${sqX.toFixed(3)}, ${sqY.toFixed(3)})">
        <!-- Back arm -->
        <path d="M-30 -174 L${lElbow[0]} ${lElbow[1]} L${lHand[0]} ${lHand[1]}" fill="none" stroke="${P.torso}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${lHand[0]}" cy="${lHand[1]}" r="9" fill="${headColor}" stroke="#1f2937" stroke-width="2.6"/>
        <!-- Capsule torso -->
        <rect x="-34" y="-186" width="68" height="96" rx="26" fill="${P.torso}" stroke="#1f2937" stroke-width="3.6"/>
        ${torsoExtra}
        <!-- Neck -->
        <rect x="-9" y="-202" width="18" height="20" rx="6" fill="${headColor}" stroke="#1f2937" stroke-width="2.4"/>
        <!-- Head with soft rim & expressive face -->
        <g transform="rotate(${headTilt.toFixed(2)} 0 -202)">
          <circle cx="0" cy="-232" r="36" fill="${headColor}" stroke="#1f2937" stroke-width="3.6"/>
          <ellipse cx="-14" cy="-244" rx="11" ry="16" fill="#fff" opacity="0.16"/>
          ${eyeSvg}${browSvg}${mouthSvg}
          ${headgear}
        </g>
        <!-- Front arm -->
        <path d="M30 -174 L${rElbow[0]} ${rElbow[1]} L${rHand[0]} ${rHand[1]}" fill="none" stroke="${P.torso}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${rHand[0]}" cy="${rHand[1]}" r="9" fill="${headColor}" stroke="#1f2937" stroke-width="2.6"/>
        ${propSvg}
      </g>
    </g>`;
  }


  // ── v9.4 VENDORED ENGINE ADAPTERS (GSAP, Anime.js v4, Vivus.js, Three.js) ──
  // Every adapter is 100% seekable, deterministic, and degrades gracefully offline!
  function vendorStatus() {
    const g = typeof window !== "undefined" ? window : {};
    return {
      gsap: Boolean(g.gsap && typeof g.gsap.timeline === "function"),
      anime: Boolean(g.anime),
      vivus: Boolean(g.Vivus),
      three: Boolean(g.THREE && typeof g.THREE.Scene === "function"),
    };
  }

  function timeline(opts = {}) {
    const g = typeof window !== "undefined" ? window : {};
    if (g.gsap && typeof g.gsap.timeline === "function") {
      return g.gsap.timeline({ paused: true, ...opts });
    }
    const items = [];
    return {
      add(fn, at = 0, dur = 1) { items.push({ fn, at, dur }); return this; },
      seek(tSec) {
        const t = Math.max(0, Number(tSec) || 0);
        items.forEach((it) => it.fn(clamp01((t - it.at) / Math.max(0.001, it.dur))));
        return this;
      },
      progress(u) { return this.seek(clamp01(u)); },
      _fallback: true,
    };
  }

  function morphPath(fromD = "", toD = "", u = 0) {
    const t = ease.inOutCubic(u);
    const numRe = /-?\d*\.?\d+/g;
    const aNums = String(fromD).match(numRe);
    const bNums = String(toD).match(numRe);
    if (!aNums || !bNums || aNums.length !== bNums.length) {
      return t < 0.5 ? String(fromD) : String(toD);
    }
    let idx = 0;
    return String(fromD).replace(numRe, () => {
      const av = Number(aNums[idx]);
      const bv = Number(bNums[idx]);
      idx++;
      return (av + (bv - av) * t).toFixed(2);
    });
  }

  function drawStroke(el, u = 0, lengthOverride = 0) {
    if (!el || !el.style) return 0;
    const p = ease.inOutCubic(u);
    let len = Number(lengthOverride) || 0;
    if (len <= 0 && typeof el.getTotalLength === "function") {
      try { len = el.getTotalLength(); } catch (_) { len = 0; }
    }
    if (len > 0) {
      el.style.strokeDasharray = `${len.toFixed(1)}`;
      el.style.strokeDashoffset = `${(len * (1 - p)).toFixed(1)}`;
    }
    return len;
  }

  function splitTextAnim(text = "", u = 0, opts = {}) {
    const mode = opts.mode === "char" ? "char" : "word";
    const tokens = mode === "char"
      ? Array.from(String(text || ""))
      : String(text || "").trim().split(/\s+/).filter(Boolean);
    const step = Number(opts.stagger ?? 0.08);
    const dur = Math.max(0.15, Number(opts.dur ?? 0.45));
    const totalSpan = Math.max(dur, (tokens.length - 1) * step + dur);
    const t = clamp01(u) * totalSpan;
    return tokens.map((token, i) => {
      const start = i * step;
      const lp = clamp01((t - start) / dur);
      return {
        token,
        index: i,
        progress: Number(lp.toFixed(3)),
        opacity: Number(ease.inOutCubic(lp).toFixed(3)),
        y: Number(((1 - ease.outBack(lp)) * 18).toFixed(2)),
      };
    });
  }

  function stagger(index, total = 1, step = 0.08, from = "start") {
    const n = Math.max(1, total);
    if (from === "center") return Number((Math.abs(index - (n - 1) / 2) * step).toFixed(3));
    if (from === "end") return Number(((n - 1 - index) * step).toFixed(3));
    return Number((Math.max(0, index) * step).toFixed(3));
  }

  function vivusProgress(svgEl, u = 0) {
    if (!svgEl || typeof svgEl.querySelectorAll !== "function") return 0;
    const p = clamp01(u);
    const g = typeof window !== "undefined" ? window : {};
    if (g.Vivus && svgEl.__sfVivus && typeof svgEl.__sfVivus.setFrameProgress === "function") {
      svgEl.__sfVivus.setFrameProgress(p);
      return p;
    }
    const strokes = svgEl.querySelectorAll("path, line, polyline, polygon, circle, ellipse, rect");
    strokes.forEach((el, i) => {
      const localU = clamp01((p * 1.35) - (i * 0.03));
      drawStroke(el, localU);
    });
    return p;
  }

  function threeScene(opts = {}) {
    const g = typeof window !== "undefined" ? window : {};
    if (!g.THREE || typeof g.THREE.Scene !== "function") {
      return { available: false, reason: "three_not_loaded" };
    }
    const THREE = g.THREE;
    const w = Number(opts.width || 540);
    const h = Number(opts.height || 960);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(Number(opts.fov || 45), w / Math.max(1, h), 0.1, 1000);
    camera.position.set(0, 0, Number(opts.cameraZ || 6));
    let renderer = null;
    try {
      if (opts.canvas) {
        renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
        renderer.setSize(w, h, false);
      }
    } catch (_) {
      return { available: false, reason: "webgl_unavailable", scene, camera };
    }
    return { available: true, THREE, scene, camera, renderer };
  }

  const API = {
    version: ENGINE_VERSION,
    hash01,
    clamp01,
    // Layer 1: givemotion (MIT patterns)
    ease,
    cameraTransform,
    lineBoil,
    taperedStrokeWidth,
    pathDrawOffset,
    transitionMask,
    sparklinePoints,
    // Layer 2: CharAI (Apache-2.0 patterns)
    solveTwoBoneIK,
    lipSyncEnvelope,
    springChain,
    characterPose,
    inferCharacterRole,
    renderRoleCharacter,
    ROLE_PALETTES,
    twoCharacterContact,
    // Layer 3: vanta_fx (browser-safe motion recipes)
    staggerDelay,
    springPop,
    audioReactivePulse,
    renderParticleBurstSvg,
    renderAmbientParticlesSvg,
    // Meta
    selectEngineLayers,
    vendorStatus,
    timeline,
    morphPath,
    drawStroke,
    splitTextAnim,
    stagger,
    vivusProgress,
    threeScene,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = API;
  }
  global.StudioFlowUnifiedMotion = API;
})(typeof window !== "undefined" ? window : globalThis);
