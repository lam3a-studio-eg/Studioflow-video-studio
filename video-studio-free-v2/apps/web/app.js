const PLATFORM_ASPECT_MAP = {
  youtube: "16:9",
  x_twitter: "16:9",
  youtube_shorts: "9:16",
  tiktok: "9:16",
  instagram_reels: "9:16",
  facebook_reels: "9:16",
  instagram_feed: "4:5",
  facebook_feed: "4:5",
  linkedin: "4:5"
};
function syncPlatformSelection(plat) {
  const p = String(plat || state.platform || "tiktok").toLowerCase();
  const aspect = PLATFORM_ASPECT_MAP[p];
  if (aspect && state.aspect !== aspect) {
    state.aspect = aspect;
    if (typeof renderCustomDropdown === "function") {
      try { renderCustomDropdown("aspect"); } catch (_) {}
    }
  }
  if (typeof renderActiveSkillsBar === "function") {
    try { renderActiveSkillsBar(); } catch (_) {}
  } else if (typeof refreshActiveSkills === "function") {
    try { refreshActiveSkills(); } catch (_) {}
  } else if (typeof updateSkillsPreview === "function") {
    try { updateSkillsPreview(); } catch (_) {}
  }
}
const STYLE_AUTO_PRESETS = {
  "kinetic-promo": {
    "dialect": "eg",
    "archetype": "trend",
    "mood": "upbeat_funk",
    "bpm": 120,
    "sfx_intensity": "high",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "auto",
    "cast_preset": null
  },
  "8bit": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "chiptune_8bit",
    "bpm": 126,
    "sfx_intensity": "high",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "dark-comedy": {
    "dialect": "eg",
    "archetype": "comedy",
    "mood": "upbeat_funk",
    "bpm": 112,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "vox-map": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "documentary_drone",
    "bpm": 92,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "data-race": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "tech_pulse",
    "bpm": 110,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "documentary": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "documentary_drone",
    "bpm": 84,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "chat-story": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 96,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "comedy_friends"
  },
  "whiteboard": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 96,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "apple-launch": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 108,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "manim": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "ambient_minimal",
    "bpm": 88,
    "sfx_intensity": "low",
    "rhythm": "slow",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "audiogram": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 90,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "swiss-editorial": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "ambient_minimal",
    "bpm": 92,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "stickman": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 104,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "shotcraft": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 114,
    "sfx_intensity": "medium",
    "rhythm": "dynamic",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "custom": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "tech_pulse",
    "bpm": 100,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  },
  "isometric-3d": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "tech_pulse",
    "bpm": 106,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "parallax-depth-3d": {
    "dialect": "ms",
    "archetype": "doc",
    "mood": "dramatic_tension",
    "bpm": 94,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "archival",
    "cast_preset": null
  },
  "glassmorphism-ui": {
    "dialect": "eg",
    "archetype": "ads",
    "mood": "tech_pulse",
    "bpm": 112,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "auto",
    "cast_preset": null
  },
  "stickman-2d": {
    "dialect": "eg",
    "archetype": "teach",
    "mood": "lofi_warm",
    "bpm": 102,
    "sfx_intensity": "medium",
    "rhythm": "balanced",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "ascii-terminal": {
    "dialect": "ms",
    "archetype": "teach",
    "mood": "chiptune_8bit",
    "bpm": 118,
    "sfx_intensity": "medium",
    "rhythm": "fast",
    "multi_speaker": false,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": null
  },
  "podcast-studio": {
    "dialect": "eg",
    "archetype": "story",
    "mood": "lofi_warm",
    "bpm": 92,
    "sfx_intensity": "low",
    "rhythm": "balanced",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "host_guest"
  },
  "debate-clash": {
    "dialect": "ms",
    "archetype": "news",
    "mood": "dramatic_tension",
    "bpm": 116,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "debate_two"
  },
  "comedy-duo": {
    "dialect": "eg",
    "archetype": "comedy",
    "mood": "upbeat_funk",
    "bpm": 116,
    "sfx_intensity": "high",
    "rhythm": "dynamic",
    "multi_speaker": true,
    "allow_archival_footage": false,
    "media_mode": "graphics_only",
    "cast_preset": "comedy_friends"
  },
  "apple-keynote": {
    "dialect": "ms",
    "archetype": "ads",
    "mood": "ambient_minimal",
    "bpm": 98,
    "sfx_intensity": "low",
    "rhythm": "slow",
    "multi_speaker": false,
    "allow_archival_footage": true,
    "media_mode": "auto",
    "cast_preset": null
  }
};
function applyStyleAutoPreset(styleId) {
  setTimeout(() => renderActiveDirectorSkills(), 0);
  if (typeof STYLE_AUTO_PRESETS === "undefined" || typeof state === "undefined") return;
  const p = STYLE_AUTO_PRESETS[styleId] || STYLE_AUTO_PRESETS["kinetic-promo"];
  if (!p) return;
  state.dialect = p.dialect;
  state.archetype = p.archetype;
  state.mood = p.mood;
  state.bpm = p.bpm;
  state.sfxIntensity = p.sfx_intensity;
  state.rhythm = p.rhythm;
  state.mediaMode = p.media_mode;
  state.allowArchival = p.allow_archival_footage !== false;
  if (p.cast_preset && typeof CAST_PRESETS_UI !== "undefined" && CAST_PRESETS_UI[p.cast_preset]) {
    state.castPreset = p.cast_preset;
    state.cast = CAST_PRESETS_UI[p.cast_preset].map((c) => ({ ...c }));
  }
  if (typeof renderCustomDropdown === "function") {
    ["dialect", "archetype", "mood", "sfx"].forEach((k) => {
      try { renderCustomDropdown(k); } catch (_) {}
    });
  }
  document.querySelectorAll(".rhythm-btn").forEach((b) => {
    b.classList.toggle("active", (b.dataset.rhythm || "balanced") === state.rhythm);
  });
  document.querySelectorAll(".cast-preset-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.preset === state.castPreset);
  });
}

/**
 * StudioFlow AI — Video Studio v5.0 (Mobile-First RTL Arabic)
 * - Custom styled dropdown menus (no plain native <select>)
 * - Visual style picker card grid (15 styles + custom)
 * - Live Render Tracker with honest progress percentage & Arabic steps
 * - Direct MP4 streaming download for Android Chrome / WebView (+ Blob & ZIP fallback)
 * - localStorage History tab (scripts + renders)
 * - Madar Digital Studio remains strictly an optional brandPreset (OFF by default)
 */

const STYLES_CATALOG = [
  { id: "kinetic-promo", icon: "⚡", name: "موشن تايبوجرافي", badge: "موصى به", desc: "رسوم متحركة + كابشن كاريوكي سريع" },
  { id: "8bit", icon: "🎮", name: "8-Bit طبي وعلمي", badge: "ريترو", desc: "تبسيط العلوم والطب بأسلوب الألعاب" },
  { id: "dark-comedy", icon: "😂", name: "كوميديا مصرية", badge: "فيرال", desc: "شخصيات معبّرة وتوقيت كوميدي" },
  { id: "vox-map", icon: "🗺️", name: "خرائط Vox", badge: "وثائقي", desc: "تحليل جغرافي وأحداث عالمية" },
  { id: "data-race", icon: "📊", name: "سباق الأرقام", badge: "بيانات", desc: "مقارنات وإحصائيات متحركة" },
  { id: "documentary", icon: "🎬", name: "ميني وثائقي 2D", badge: "سردي", desc: "إيقاع هادئ وقصص عميقة" },
  { id: "chat-story", icon: "💬", name: "قصة محادثة", badge: "شات", desc: "رسائل وتفاعل مثل واتساب" },
  { id: "whiteboard", icon: "✍️", name: "رسم سبورة", badge: "تعليمي", desc: "شرح بالخطوات والرسومات" },
  { id: "apple-launch", icon: "📱", name: "إطلاق منتج", badge: "بريميوم", desc: "عرض نظيف للمنتجات والتطبيقات" },
  { id: "manim", icon: "∑", name: "معادلات ورياضيات", badge: "أكاديمي", desc: "تبسيط الفيزياء والمعادلات" },
  { id: "audiogram", icon: "🎙️", name: "بودكاست ويف", badge: "صوتي", desc: "موجة صوتية ومقتطفات بودكاست" },
  { id: "swiss-editorial", icon: "📰", name: "تقرير سويسري", badge: "تحليلي", desc: "شبكة نظيفة ومعلومات مركزة" },
  { id: "stickman", icon: "🧍", name: "ستيك مان", badge: "خفيف", desc: "شخصيات خطية سريعة وممتعة" },
  { id: "shotcraft", icon: "🎥", name: "شوت كرافت", badge: "إعلاني", desc: "لقطات منتجات سريعة واحترافية" },
  { id: "custom", icon: "✨", name: "ستايل مخصص", badge: "حر", desc: "اكتب وصفك الخاص للستايل" },
  { id: "isometric-3d", icon: "🧊", name: "أيزومتريك 3D / طبقات مجسمة", badge: "3D جديد", desc: "طبقات مجسمة ثلاثية الأبعاد بعمق واضح" },
  { id: "parallax-depth-3d", icon: "🌀", name: "عمق 3D / بارالاكس", badge: "3D جديد", desc: "حركة كاميرا وعمق متعدد الطبقات" },
  { id: "glassmorphism-ui", icon: "🪟", name: "واجهة زجاجية / Glassmorphism", badge: "عصري", desc: "بطاقات زجاجية شفافة وإضاءة ناعمة" },
  { id: "stickman-2d", icon: "✏️", name: "ستيكمان 2D / شرح مبسط", badge: "تعليمي", desc: "شرح سريع بشخصيات خطية معبرة" },
  { id: "ascii-terminal", icon: "💻", name: "تيرمينال / ASCII ريترو", badge: "تقني", desc: "أسلوب كود وشاشة طرفية ريترو" },
  { id: "podcast-studio", icon: "🎧", name: "بودكاست استوديو / حوار متعدد", badge: "حوار", multiSpeaker: true, desc: "شخصيات متعددة مع إضاءة وموجة للمتحدث" },
  { id: "debate-clash", icon: "⚔️", name: "مناظرة / جدال", badge: "حوار", multiSpeaker: true, desc: "شاشة منقسمة ومقياس حجج ديناميكي" },
  { id: "comedy-duo", icon: "🎭", name: "ثنائي كوميدي / خناقة طريفة", badge: "حوار", multiSpeaker: true, desc: "شخصيتان 2D بحركة فم وتفاعلات طريفة" },
  { id: "apple-keynote", icon: "⬛", name: "كي نوت سينمائي / إطلاق مبسط", badge: "سينمائي", desc: "مسرح مظلم مينيمال وعرض فخم" },
];

const VISUAL_TYPES_AR = [
  { id: "comparison_clocks", label: "مقارنة بساعتين" },
  { id: "split_compare", label: "مقارنة منقسمة" },
  { id: "big_stat_counter", label: "رقم كبير متحرك" },
  { id: "animated_bar_chart", label: "رسم بياني بالأعمدة" },
  { id: "timeline_steps", label: "خط زمني" },
  { id: "iso_stack_diagram", label: "رسم أيزومتريك ثلاثي" },
  { id: "quote_spotlight", label: "اقتباس مميز" },
  { id: "flow_connectors", label: "مخطط خطوات" },
  { id: "dialogue_bubbles", label: "حوار وفقاعات" },
  { id: "wave_visualizer", label: "موجة صوتية" },
  { id: "map_route", label: "مسار وخريطة" },
  { id: "keynote_card", label: "بطاقة عرض رئيسية" },
  { id: "whiteboard_draw", label: "رسم سبورة" },
  { id: "comic_beat", label: "مشهد كوميدي" },
  { id: "podcast_stage", label: "استوديو بودكاست" },
  { id: "debate_split", label: "مناظرة منقسمة (VS)" },
  { id: "comedy_duo_stage", label: "شخصيتان كوميدي" },
  { id: "chat_thread", label: "محادثة شات تفاعلية" },
];

const CAST_PRESETS_UI = {
  host_guest: [
    { id: "host", name_ar: "المذيع", role: "host", dialect: "eg", voice_archetype: "teach", tone: "curious", avatar_color: "#06D6A0", side: "right" },
    { id: "guest", name_ar: "الضيف الخبير", role: "guest", dialect: "eg", voice_archetype: "story", tone: "confident", avatar_color: "#38BDF8", side: "left" },
  ],
  debate_two: [
    { id: "side_a", name_ar: "الطرف الأول", role: "pro", dialect: "eg", voice_archetype: "news", tone: "assertive", avatar_color: "#FF4D4D", side: "right" },
    { id: "side_b", name_ar: "الطرف الثاني", role: "con", dialect: "eg", voice_archetype: "doc", tone: "skeptical", avatar_color: "#38BDF8", side: "left" },
  ],
  comedy_friends: [
    { id: "friend_a", name_ar: "أحمد", role: "host", dialect: "eg", voice_archetype: "comedy", tone: "excited", avatar_color: "#FFD166", side: "right" },
    { id: "friend_b", name_ar: "كريم", role: "guest", dialect: "eg", voice_archetype: "story", tone: "sarcastic", avatar_color: "#EF476F", side: "left" },
  ],
  panel_three: [
    { id: "host", name_ar: "المدير", role: "host", dialect: "eg", voice_archetype: "teach", tone: "calm", avatar_color: "#06D6A0", side: "right" },
    { id: "expert_a", name_ar: "سارة", role: "guest", dialect: "eg", voice_archetype: "doc", tone: "analytical", avatar_color: "#38BDF8", side: "center" },
    { id: "expert_b", name_ar: "طارق", role: "guest", dialect: "eg", voice_archetype: "comedy", tone: "playful", avatar_color: "#FFD166", side: "left" },
  ],
};

const PLATFORM_BRAND_SVGS = {
  tiktok: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#25F4EE" d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" transform="translate(-0.6 -0.4)"/><path fill="#FE2C55" d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" transform="translate(0.6 0.4)"/><path fill="#FFFFFF" d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z"/></svg>`,
  instagram_reels: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igReelsG" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FEDA75"/><stop offset="35%" stop-color="#FA7E1E"/><stop offset="65%" stop-color="#D62976"/><stop offset="100%" stop-color="#4F5BD5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#igReelsG)"/><path fill="#FFFFFF" d="M2 8h20v1.8H2zM7.2 2l2.6 6H7.6L5 2zm6.1 0l2.6 6h-2.2l-2.6-6z" opacity="0.92"/><polygon fill="#FFFFFF" points="10,12 10,18.2 15.6,15.1"/></svg>`,
  instagram_feed: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igFeedG" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FEDA75"/><stop offset="35%" stop-color="#FA7E1E"/><stop offset="65%" stop-color="#D62976"/><stop offset="100%" stop-color="#4F5BD5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#igFeedG)"/><rect x="6" y="6" width="12" height="12" rx="3.8" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="15.8" cy="8.2" r="1.1" fill="#FFFFFF"/></svg>`,
  youtube_shorts: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FF0033" d="M17.77 10.32l-1.2-.5L18 9.06a3.74 3.74 0 0 0-3.5-6.62L6 6.94a3.74 3.74 0 0 0 .23 6.74l1.2.49L6 14.93a3.75 3.75 0 0 0 3.5 6.63l8.5-4.5a3.74 3.74 0 0 0-.23-6.74Z"/><polygon fill="#FFFFFF" points="10,14.65 15,12 10,9.35"/></svg>`,
  youtube: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000"/><polygon fill="#FFFFFF" points="10,8.7 15.8,12 10,15.3"/></svg>`,
  facebook_reels: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1877F2"/><path fill="#FFFFFF" d="M2 8h20v1.8H2zM7.2 2l2.6 6H7.6L5 2zm6.1 0l2.6 6h-2.2l-2.6-6z" opacity="0.9"/><polygon fill="#FFFFFF" points="10,12 10,18.2 15.6,15.1"/></svg>`,
  facebook_feed: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1877F2"/><path fill="#FFFFFF" d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.5 1.54-1.5h1.64V4.6a22 22 0 0 0-2.4-.12c-2.37 0-4 1.45-4 4.1v2.32H7.6V14h2.68v8h3.22Z"/></svg>`,
  linkedin: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2"/><path fill="#FFFFFF" d="M7.5 10.2v7.3h2.4v-7.3H7.5ZM8.7 6.4a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8ZM11.6 10.2v7.3H14v-3.8c0-1 .2-2 1.46-2 1.24 0 1.26 1.16 1.26 2.06v3.74h2.4v-4.2c0-2.06-.44-3.64-2.85-3.64-1.16 0-1.93.64-2.25 1.24h-.03v-1.05h-2.39Z"/></svg>`,
  x_twitter: `<svg class="platform-svg-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#0F1419" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><path fill="#FFFFFF" d="M16.98 6h2.2l-4.8 5.48L20 18.8h-4.43l-3.47-4.54-3.97 4.54H5.92l5.13-5.86L5.6 6h4.54l3.14 4.15L16.98 6Zm-.77 11.49h1.22L9.47 7.25H8.16l8.05 10.24Z"/></svg>`,
};

const DROPDOWN_CONFIGS = {
  platform: {
    label: "المنصة المستهدفة",
    options: [
      { value: "tiktok", icon: PLATFORM_BRAND_SVGS.tiktok, title: "TikTok", desc: "9:16 — إيقاع سريع ومنطقة أمان سفلية 26%" },
      { value: "instagram_reels", icon: PLATFORM_BRAND_SVGS.instagram_reels, title: "Instagram Reels", desc: "9:16 — هوك سريع ومنطقة أمان سفلية 24%" },
      { value: "youtube_shorts", icon: PLATFORM_BRAND_SVGS.youtube_shorts, title: "YouTube Shorts", desc: "9:16 — احتفاظ عالي ومنطقة أمان سفلية 23%" },
      { value: "facebook_reels", icon: PLATFORM_BRAND_SVGS.facebook_reels, title: "Facebook Reels", desc: "9:16 — هوك واضح ومنطقة أمان سفلية 24%" },
      { value: "instagram_feed", icon: PLATFORM_BRAND_SVGS.instagram_feed, title: "Instagram Feed", desc: "4:5 — تصميم تحريري متوازن للفيد" },
      { value: "facebook_feed", icon: PLATFORM_BRAND_SVGS.facebook_feed, title: "Facebook Feed", desc: "4:5 — وضوح فوري للتشغيل الصامت" },
      { value: "youtube", icon: PLATFORM_BRAND_SVGS.youtube, title: "YouTube (16:9)", desc: "16:9 — فصول ومحتوى طويل + End Screen" },
      { value: "linkedin", icon: PLATFORM_BRAND_SVGS.linkedin, title: "LinkedIn", desc: "4:5 — محتوى مهني وتحليلي واضح" },
      { value: "x_twitter", icon: PLATFORM_BRAND_SVGS.x_twitter, title: "X / Twitter", desc: "16:9 — بداية صادمة وكابشن عالي التباين" },
    ],
  },
  dialect: {
    label: "اللهجة",
    options: [
      { value: "eg", icon: "🇪🇬", title: "مصري عامي", desc: "الأفضل للشرح والكوميديا والريلز" },
      { value: "ms", icon: "📖", title: "فصحى مبسطة", desc: "مناسبة للوثائقي والعلم والمحتوى الرسمي" },
      { value: "sa", icon: "🇸🇦", title: "سعودي / خليجي", desc: "نبرة طبيعية للجمهور الخليجي" },
      { value: "sh", icon: "🇱🇧", title: "شامي", desc: "أسلوب دافئ وقريب للمشاهد" },
    ],
  },
  aspect: {
    label: "مقاس الفيديو",
    options: [
      { value: "9:16", icon: "▯", title: "9:16 عمودي (Reels/Shorts)", desc: "1080×1920 — مناسب للهاتف" },
      { value: "16:9", icon: "▭", title: "16:9 أفقي (YouTube)", desc: "1920×1080 — عرضي" },
      { value: "1:1", icon: "◻", title: "1:1 مربع", desc: "1080×1080 — فيد السوشيال" },
      { value: "4:5", icon: "▯", title: "4:5 بورتريه (LinkedIn)", desc: "1080×1350 — ممتاز للفيد" },
    ],
  },
  duration: {
    label: "المدة المستهدفة",
    options: [
      { value: "15", icon: "⚡", title: "15 ثانية", desc: "سريع وخاطف" },
      { value: "30", icon: "⏱", title: "30 ثانية", desc: "المثالي للريلز والشورتس" },
      { value: "45", icon: "🎬", title: "45 ثانية", desc: "شرح متوسط متوازن" },
      { value: "60", icon: "📽", title: "60 ثانية", desc: "تفصيل كامل للقصة" },
      { value: "90", icon: "🎞", title: "90 ثانية", desc: "وثائقي قصير معمّق" },
      { value: "600", icon: "🎬", title: "10 دقائق (وثائقي)", desc: "5 فصول مترابطة — يُنصح بـ 16:9" },
      { value: "900", icon: "📽", title: "15 دقيقة (وثائقي)", desc: "8 فصول مترابطة — يُنصح بـ 16:9" },
      { value: "1200", icon: "🎥", title: "20 دقيقة (وثائقي)", desc: "10 فصول مترابطة — يُنصح بـ 16:9" },
    ],
  },
  archetype: {
    label: "نبرة الصوت (Arabic Voice Studio)",
    options: [
      { value: "teach", icon: "🎓", title: "شرح وتعليم", desc: "واضح وهادئ وموثوق" },
      { value: "doc", icon: "🎥", title: "وثائقي عميق", desc: "رصين ومشوق للسرد التاريخي" },
      { value: "news", icon: "🗞", title: "إخباري / تحليلي", desc: "إيقاع واضح ومباشر" },
      { value: "trend", icon: "⚡", title: "سريع / ترند", desc: "طاقة عالية للريلز والشورتس" },
      { value: "comedy", icon: "😄", title: "كوميدي وحيوي", desc: "مناسب للمواقف الساخرة" },
      { value: "ads", icon: "📢", title: "إعلاني وحماسي", desc: "إيقاع قوي للمبيعات" },
      { value: "story", icon: "🌙", title: "حكواتي / سردي", desc: "نبرة قصصية جذابة" },
    ],
  },
  brand: {
    label: "الهوية البصرية (اختياري)",
    options: [
      { value: "none", icon: "○", title: "بدون هوية محددة (عام)", desc: "الافتراضي — محايد لأي مشروع" },
      { value: "madar", icon: "◈", title: "مدار الرقمية (Preset اختياري)", desc: "يفعّل قاعدة عدم ذكر أسعار ثابتة" },
      { value: "custom", icon: "✎", title: "هوية مخصصة", desc: "أدخل تفاصيل براندك يدوياً" },
    ],
  },
  fps: {
    label: "معدل الإطارات",
    options: [
      { value: "30", icon: "🎞", title: "30 FPS", desc: "متوازن وسريع في الريندر" },
      { value: "24", icon: "🎥", title: "24 FPS", desc: "طابع سينمائي" },
      { value: "60", icon: "⚡", title: "60 FPS", desc: "حركة فائقة السلاسة" },
    ],
  },
  mood: {
    label: "الخلفية الصوتية",
    options: [
      { value: "documentary_drone", icon: "🎻", title: "وثائقية عميقة", desc: "مناسبة للتاريخ والقصص" },
      { value: "lofi_warm", icon: "☕", title: "دافئة / Lo-Fi", desc: "للشرح والبودكاست والمحادثات" },
      { value: "tech_pulse", icon: "🔮", title: "تقنية حديثة", desc: "للعلوم والمنتجات والبيانات" },
      { value: "upbeat_funk", icon: "🎉", title: "حيوية / إيقاعية", desc: "للكوميديا والعروض السريعة" },
      { value: "dramatic_tension", icon: "🔥", title: "توتر درامي", desc: "للمناظرات والإثارة" },
      { value: "chiptune_8bit", icon: "👾", title: "ريترو 8-Bit", desc: "للألعاب والإنفوجرافيك" },
      { value: "ambient_minimal", icon: "🌿", title: "هادئة نظيفة", desc: "بسيطة ومريحة فوق الصوت" },
      { value: "none", icon: "🔇", title: "بدون موسيقى", desc: "صوت بشري فقط" },
    ],
  },
};

const STORAGE_KEYS = {
  workerUrl: "sf_v4_worker_url",
  activeJob: "sf_v4_active_job",
  history: "sf_v4_history",
};

const state = {
  mode: "idea",
  style: window.STUDIO_CONFIG?.DEFAULT_STYLE || "kinetic-promo",
  platform: window.STUDIO_CONFIG?.DEFAULT_PLATFORM || "instagram_reels",
  dialect: window.STUDIO_CONFIG?.DEFAULT_DIALECT || "eg",
  aspect: "9:16",
  duration: "30",
  archetype: "teach",
  brand: "none", // strictly OFF by default
  fps: "30",
  mood: "documentary_drone",
  rhythm: "balanced",
  autoMixStyles: false,
  secondaryStyles: [],
  castPreset: "host_guest",
  cast: CAST_PRESETS_UI.host_guest.map((c) => ({ ...c })),
  workerUrl: (localStorage.getItem(STORAGE_KEYS.workerUrl) || window.STUDIO_CONFIG?.WORKER_BASE_URL || "").replace(/\/$/, ""),
  project: null, // { title, hooks, scene_json, created_at, job_id?, download_mp4_url?, download_url? }
  activeJobId: null,
  dispatchedAt: localStorage.getItem("sf_v5_dispatched_at") || "",
  pollTimer: null,
  elapsedTimer: null,
  renderStartedAt: null,
  lastStatus: null,
  history: [],
};

// ---------------- Utils ----------------
function $(id) { return document.getElementById(id); }

function showToast(msg, ms = 3200) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), ms);
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatSec(sec) {
  const n = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(n / 60)).padStart(2, "0");
  const s = String(n % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function normalizeSceneLocal(raw, fallbackTitle = "مشروع جديد") {
  const root = raw && typeof raw === "object" ? raw : {};
  const obj = root.scene_json && typeof root.scene_json === "object" ? root.scene_json : root;
  const keys = ["scenes", "script_lines", "beats", "script", "segments", "shots", "slides", "frames", "timeline"];
  const candidates = [];
  for (const src of [root, obj, root.data].filter((x) => x && typeof x === "object")) {
    for (const k of keys) {
      if (Array.isArray(src[k]) && src[k].length > 0) candidates.push(src[k]);
    }
  }
  candidates.sort((a, b) => b.length - a.length);
  const trimArabicWordsLocal = (str, maxLen = 58) => {
    const s = String(str || "").replace(/\s+/g, " ").trim();
    if (s.length <= maxLen) return s;
    const cut = s.slice(0, maxLen);
    const sp = cut.lastIndexOf(" ");
    return (sp > 16 ? cut.slice(0, sp) : cut).trim();
  };
  const PLACEHOLDER_RE = /^(?:مشهد|المشهد|لقطة|فقرة|scene|shot|slide|frame|beat)\s*#?\d{1,3}\s*[:.-]?$/i;
  const list = (candidates[0] || []).filter((s) => {
    const txt = String(s?.narration || s?.voiceover || s?.text || s?.line || s?.caption || s?.headline || "").trim();
    return txt.length >= 2 && !PLACEHOLDER_RE.test(txt);
  });
  let cursor = 0;
  const scenes = list.map((s, idx) => {
    const startRaw = Number(s?.start_sec ?? s?.start);
    const start_sec = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : cursor;
    const endRaw = Number(s?.end_sec ?? s?.end);
    const end_sec = Number.isFinite(endRaw) && endRaw > start_sec ? endRaw : start_sec + 4;
    cursor = end_sec;
    const narration = String(s?.narration || s?.voiceover || s?.text || s?.line || s?.caption || s?.headline || "").trim();
    const rawHead = String(s?.headline || "").trim();
    return {
      id: String(s?.id || `s${idx + 1}`),
      start_sec,
      end_sec,
      speaker: String(s?.speaker || "host"),
      headline: trimArabicWordsLocal(rawHead && !PLACEHOLDER_RE.test(rawHead) ? rawHead : narration, 58),
      narration,
      on_screen: String(s?.on_screen || s?.visual || ""),
      visual_type: String(s?.visual_type || ["clocks", "light", "formula", "bars"][idx % 4]),
      broll_query: String(s?.broll_query || s?.media_query || "").trim().slice(0, 120),
      media_type: ["video", "image", "auto", "none"].includes(String(s?.media_type || "").toLowerCase()) ? String(s.media_type).toLowerCase() : "auto",
      broll_preference: String(s?.broll_preference || "").trim().slice(0, 80),
      expression: String(s?.expression || s?.emotion || "neutral"),
    };
  });
  const aspect = ["9:16", "16:9", "1:1", "4:5"].includes(obj.meta?.aspect_ratio || state.aspect)
    ? (obj.meta?.aspect_ratio || state.aspect) : "9:16";
  const width = aspect === "16:9" ? 1920 : 1080;
  const height = aspect === "9:16" ? 1920 : (aspect === "4:5" ? 1350 : 1080);
  const duration_sec = scenes.length > 0 ? Math.max(3, Math.ceil(scenes[scenes.length - 1].end_sec)) : Number(state.duration) || 30;
  return {
    meta: {
      title: String(obj.meta?.title || fallbackTitle),
      platform: String(obj.meta?.platform || state.platform),
      archive_resources: obj.meta?.archive_resources || getArchiveResourcesConfig(),
      style: String(obj.meta?.style || state.style),
      custom_style: String(obj.meta?.custom_style || $("customStyleInput")?.value || ""),
      aspect_ratio: aspect,
      width,
      height,
      fps: Number(obj.meta?.fps || state.fps) || 30,
      duration_sec,
      dialect: String(obj.meta?.dialect || state.dialect),
      archetype: String(obj.meta?.archetype || state.archetype),
      rhythm: String(obj.meta?.rhythm || state.rhythm || "balanced"),
      media_mode: String(obj.meta?.media_mode || state.mediaMode || "auto"),
      allow_archival_footage: obj.meta?.allow_archival_footage !== undefined ? Boolean(obj.meta.allow_archival_footage) : (state.allowArchival !== false),
      auto_mix_styles: Boolean(obj.meta?.auto_mix_styles ?? state.autoMixStyles),
      multi_speaker: Boolean(obj.meta?.multi_speaker ?? (STYLES_CATALOG.find((s) => s.id === state.style) || {}).multiSpeaker),
      cast_preset: Boolean(obj.meta?.multi_speaker ?? (STYLES_CATALOG.find((s) => s.id === state.style) || {}).multiSpeaker) ? String(obj.meta?.cast_preset || state.castPreset || "host_guest") : "",
      cast: Boolean(obj.meta?.multi_speaker ?? (STYLES_CATALOG.find((s) => s.id === state.style) || {}).multiSpeaker) ? (Array.isArray(obj.meta?.cast) && obj.meta.cast.length ? obj.meta.cast : state.cast) : [],
      captions: "rtl_karaoke",
      brand_preset: String(obj.meta?.brand_preset || state.brand || "none"),
      no_prices_rule: (obj.meta?.brand_preset || state.brand) === "madar",
    },
    audio: {
      music_mood: String(obj.audio?.music_mood || state.mood),
      bpm: Number(obj.audio?.bpm || state.bpm || 100),
      sfx_intensity: String(obj.audio?.sfx_intensity || state.sfxIntensity || "subtle"),
      sfx_enabled: String(obj.audio?.sfx_intensity || state.sfxIntensity || "subtle") !== "off",
    },
    scenes,
  };
}

// ---------------- Custom Styled Dropdowns ----------------
function renderCustomDropdown(key) {
  const host = $(`dd-${key}`);
  const cfg = DROPDOWN_CONFIGS[key];
  if (!host || !cfg) return;
  const curVal = state[key];
  const curOpt = cfg.options.find((o) => o.value === curVal) || cfg.options[0];

  host.innerHTML = `
    <div class="cdd" data-key="${key}">
      <span class="cdd-label">${escapeHtml(cfg.label)}</span>
      <button type="button" class="cdd-trigger" aria-haspopup="listbox">
        <span class="cdd-val">
          <span class="cdd-opt-ico">${curOpt.icon}</span>
          <span class="cdd-val-txt">
            <strong>${escapeHtml(curOpt.title)}</strong>
            <small>${escapeHtml(curOpt.desc)}</small>
          </span>
        </span>
        <span class="cdd-arrow">⌄</span>
      </button>
      <div class="cdd-menu" role="listbox">
        ${cfg.options.map((o) => `
          <button type="button" class="cdd-opt ${o.value === curVal ? "selected" : ""}" data-value="${escapeHtml(o.value)}">
            <span class="cdd-opt-ico">${o.icon}</span>
            <span class="cdd-opt-body">
              <strong>${escapeHtml(o.title)}</strong>
              <small>${escapeHtml(o.desc)}</small>
            </span>
            <span class="cdd-check">${o.value === curVal ? "✓" : ""}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  const wrap = host.querySelector(".cdd");
  wrap.querySelector(".cdd-trigger").addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    document.querySelectorAll(".cdd.open").forEach((el) => el.classList.remove("open"));
    if (!isOpen) wrap.classList.add("open");
  });
  wrap.querySelectorAll(".cdd-opt").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      state[key] = btn.dataset.value;
      renderCustomDropdown(key);
      if (key === "brand") {
        $("customBrandWrap").classList.toggle("hidden", state.brand !== "custom");
      }
      if (key === "duration" && Number(state.duration) >= 600 && state.aspect !== "16:9") {
        state.aspect = "16:9";
        renderCustomDropdown("aspect");
        showToast("تم ضبط المقاس على 16:9 تلقائياً للوثائقي الطويل");
      }
    });
  });
}

document.addEventListener("click", () => {
  document.querySelectorAll(".cdd.open").forEach((el) => el.classList.remove("open"));
});

// ---------------- Style Picker Grid ----------------
function renderCastPanel() {
  const panel = $("castConfigPanel");
  const rows = $("castRows");
  if (!panel || !rows) return;
  const stObj = STYLES_CATALOG.find((s) => s.id === state.style);
  const isMulti = Boolean(stObj && stObj.multiSpeaker);
  panel.classList.toggle("hidden", !isMulti);
  if (!isMulti) return;
  rows.innerHTML = (state.cast || []).map((c, idx) => `
    <div class="cast-row">
      <input type="text" value="${c.name_ar || ""}" data-cidx="${idx}" data-cf="name_ar" placeholder="الاسم" />
      <select data-cidx="${idx}" data-cf="dialect">
        <option value="eg" ${c.dialect === "eg" ? "selected" : ""}>مصري</option>
        <option value="ms" ${c.dialect === "ms" ? "selected" : ""}>فصحى</option>
        <option value="sa" ${c.dialect === "sa" ? "selected" : ""}>سعودي</option>
        <option value="sh" ${c.dialect === "sh" ? "selected" : ""}>شامي</option>
      </select>
      <select data-cidx="${idx}" data-cf="voice_archetype">
        <option value="teach" ${c.voice_archetype === "teach" ? "selected" : ""}>تعليم</option>
        <option value="story" ${c.voice_archetype === "story" ? "selected" : ""}>سردي</option>
        <option value="comedy" ${c.voice_archetype === "comedy" ? "selected" : ""}>كوميدي</option>
        <option value="news" ${c.voice_archetype === "news" ? "selected" : ""}>إخباري</option>
        <option value="doc" ${c.voice_archetype === "doc" ? "selected" : ""}>وثائقي</option>
      </select>
    </div>`).join("");
  rows.querySelectorAll("input,select").forEach((el) => {
    el.addEventListener("change", () => {
      const i = Number(el.dataset.cidx);
      const f = el.dataset.cf;
      if (state.cast[i]) state.cast[i][f] = el.value;
    });
  });
}

function renderStyleGrid() {
  const pill = $("styleCountPill");
  if (pill) pill.textContent = `${STYLES_CATALOG.length} ستايل`;
  const grid = $("styleGrid");
  grid.innerHTML = STYLES_CATALOG.map((s) => `
    <button type="button" class="style-card ${state.style === s.id ? "active" : ""}" data-style="${s.id}">
      <div class="st-top">
        <span class="st-ico">${s.icon}</span>
        <span class="st-badge">${escapeHtml(s.badge)}</span>
      </div>
      <strong>${escapeHtml(s.name)}</strong>
      <small>${escapeHtml(s.desc)}</small>
    </button>
  `).join("");
  grid.querySelectorAll(".style-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.style = btn.dataset.style;
      applyStyleAutoPreset(state.style);
      renderStyleGrid();
  renderCastPanel();
  document.querySelectorAll(".rhythm-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.rhythm = btn.dataset.rhythm || "balanced";
      document.querySelectorAll(".rhythm-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });
  const amToggle = $("autoMixToggle");
  if (amToggle) amToggle.addEventListener("change", () => { state.autoMixStyles = Boolean(amToggle.checked); });
  document.querySelectorAll(".cast-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pk = btn.dataset.preset;
      if (CAST_PRESETS_UI[pk]) {
        state.castPreset = pk;
        state.cast = CAST_PRESETS_UI[pk].map((c) => ({ ...c }));
        document.querySelectorAll(".cast-preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderCastPanel();
      }
    });
  });
      renderCastPanel();
      $("customStyleWrap").classList.toggle("hidden", state.style !== "custom");
    });
  });
}

// ---------------- Tabs ----------------
function switchTab(tabId) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabId}`));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------------- History (localStorage) ----------------
function loadHistory() {
  try {
    state.history = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || "[]");
  } catch {
    state.history = [];
  }
  renderHistory();
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history.slice(0, 30)));
  } catch { /* ignore quota */ }
  renderHistory();
}

function upsertHistory(entry) {
  const idx = state.history.findIndex((h) => h.id === entry.id);
  if (idx >= 0) {
    state.history[idx] = { ...state.history[idx], ...entry, updated_at: Date.now() };
  } else {
    state.history.unshift({ ...entry, updated_at: Date.now() });
  }
  saveHistory();
}

function renderHistory() {
  const badge = $("historyBadge");
  badge.textContent = String(state.history.length);
  badge.classList.toggle("hidden", state.history.length === 0);

  const list = $("historyList");
  if (state.history.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-ico">◷</div>
        <strong>السجل فارغ حالياً</strong>
        <p>كل سكريبت تولّده أو فيديو ترندره هيظهر هنا تلقائياً.</p>
      </div>`;
    return;
  }

  list.innerHTML = state.history.map((h) => `
    <div class="history-card">
      <div class="history-head">
        <div>
          <strong>${escapeHtml(h.title || "مشروع فيديو")}</strong>
          <div class="history-meta">${escapeHtml(h.style || "")} · ${h.scene_json?.scenes?.length || 0} مشاهد · ${new Date(h.updated_at || h.created_at || Date.now()).toLocaleString("ar-EG")}</div>
        </div>
        <span class="mini-pill">${h.status === "completed" ? "مكتمل" : (h.status === "failed" ? "فشل" : "مسودة")}</span>
      </div>
      <div class="row-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-h-open="${escapeHtml(h.id)}">فتح وتعديل</button>
        ${h.download_mp4_url ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(h.download_mp4_url)}" download>تحميل MP4</a>` : ""}
        <button type="button" class="btn btn-ghost btn-sm" data-h-del="${escapeHtml(h.id)}">حذف</button>
      </div>
    </div>
  `).join("");

  list.querySelectorAll("[data-h-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.history.find((x) => x.id === btn.dataset.hOpen);
      if (!item) return;
      state.project = item;
      renderScenesTab();
      if (item.download_mp4_url || item.download_url) {
        showVideoResult({
          job_id: item.job_id || item.id,
          download_mp4_url: item.download_mp4_url,
          download_url: item.download_url,
          artifact_size_bytes: item.artifact_size_bytes,
        });
      }
      switchTab("script");
    });
  });

  list.querySelectorAll("[data-h-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.history = state.history.filter((x) => x.id !== btn.dataset.hDel);
      saveHistory();
    });
  });
}

// ---------------- Scenes Editor Tab ----------------
function renderScenesTab() {
  const proj = state.project;
  const badge = $("scenesBadge");
  if (!proj || !proj.scene_json) {
    badge.classList.add("hidden");
    return;
  }
  const sc = proj.scene_json.scenes || [];
  badge.textContent = String(sc.length);
  badge.classList.toggle("hidden", sc.length === 0);

  $("projectTitleDisplay").textContent = proj.scene_json.meta?.title || "المشاهد والسكريبت";
  $("projectMetaDisplay").textContent = `${sc.length} مشاهد · ${proj.scene_json.meta?.duration_sec || 0} ثانية · ${proj.scene_json.meta?.aspect_ratio || "9:16"}`;

  const hooksEl = $("hooksStrip");
  if (Array.isArray(proj.hooks) && proj.hooks.length > 0) {
    hooksEl.classList.remove("hidden");
    hooksEl.innerHTML = `<strong>أقوى خيارات الـ Hook:</strong>` + proj.hooks.slice(0, 3).map((h) => `<div class="hook-item">• ${escapeHtml(typeof h === "string" ? h : (h.text || h.hook || JSON.stringify(h)))}</div>`).join("");
  } else {
    hooksEl.classList.add("hidden");
  }

  $("scenesList").innerHTML = sc.map((s, idx) => `
    <div class="scene-card" data-idx="${idx}">
      <div class="scene-top">
        <span class="scene-time">${s.start_sec}s → ${s.end_sec}s</span>
        <span class="scene-type-tag">${escapeHtml(s.visual_type || "auto")}</span>
        <button type="button" class="scene-del" data-del="${idx}">حذف</button>
      </div>
      <div class="field-group">
        <label class="field-label">عنوان المشهد</label>
        <input class="studio-input" data-f="headline" value="${escapeHtml(s.headline || "")}" />
      </div>
      <div class="field-group">
        <label class="field-label">نص التعليق الصوتي (Voiceover)</label>
        <textarea class="studio-textarea" rows="2" data-f="narration">${escapeHtml(s.narration || "")}</textarea>
      </div>
      <div class="scene-grid">
        <div class="field-group">
          <label class="field-label">تخطيط المشهد</label>
          <input class="studio-input" dir="ltr" data-f="visual_type" value="${escapeHtml(s.visual_type || "")}" />
        </div>
        <div class="field-group">
          <label class="field-label">المدة (ثواني)</label>
          <input class="studio-input" type="number" min="1" max="30" data-f="dur" value="${Math.max(1, Number(s.end_sec) - Number(s.start_sec))}" />
        </div>
      </div>
    </div>
  `).join("");

  $("scenesList").querySelectorAll(".scene-card").forEach((card) => {
    const idx = Number(card.dataset.idx);
    card.querySelectorAll("[data-f]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const f = inp.dataset.f;
        if (f === "dur") {
          const d = Math.max(1, Number(inp.value) || 4);
          let cursor = 0;
          proj.scene_json.scenes[idx].end_sec = proj.scene_json.scenes[idx].start_sec + d;
          proj.scene_json.scenes = proj.scene_json.scenes.map((x) => {
            const len = Math.max(1, Number(x.end_sec) - Number(x.start_sec));
            const out = { ...x, start_sec: cursor, end_sec: cursor + len };
            cursor += len;
            return out;
          });
          proj.scene_json.meta.duration_sec = Math.ceil(cursor);
          renderScenesTab();
        } else {
          proj.scene_json.scenes[idx][f] = inp.value;
        }
        $("sceneJsonEditor").value = JSON.stringify(proj.scene_json, null, 2);
        upsertHistory(proj);
      });
    });
    card.querySelector("[data-del]").addEventListener("click", () => {
      if (proj.scene_json.scenes.length <= 1) return showToast("لازم يكون في مشهد واحد على الأقل");
      proj.scene_json.scenes.splice(idx, 1);
      proj.scene_json = normalizeSceneLocal(proj.scene_json, proj.title);
      renderScenesTab();
      upsertHistory(proj);
    });
  });

  $("sceneJsonEditor").value = JSON.stringify(proj.scene_json, null, 2);
}

// ---------------- Worker Health ----------------
async function checkHealth() {
  const pill = $("connPill");
  const label = $("connLabel");
  if (!state.workerUrl) {
    pill.className = "conn-pill";
    label.textContent = "وضع تجريبي (اضبط الرابط)";
    $("healthCard").innerHTML = `<div class="health-item"><span>الحالة</span><span class="health-off">لم يتم إدخال رابط Worker</span></div>`;
    return;
  }
  try {
    const res = await fetch(`${state.workerUrl}/api/health`);
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error("health failed");
    pill.className = "conn-pill ok";
    label.textContent = "متصل بالـ Worker";
    const c = data.configured || {};
    $("healthCard").innerHTML = [
      ["الذكاء الاصطناعي (Groq)", c.groq],
      ["Arabic Voice Studio", c.voice_studio],
      ["GitHub Actions", c.github_actions],
      ["تخزين R2", c.r2],
    ].map(([k, v]) => `
      <div class="health-item">
        <span>${k}</span>
        <span class="${v ? "health-ok" : "health-off"}">${v ? "✓ جاهز" : "غير مضبوط"}</span>
      </div>
    `).join("");
  } catch {
    pill.className = "conn-pill err";
    label.textContent = "تعذر الاتصال";
    $("healthCard").innerHTML = `<div class="health-item"><span>خطأ</span><span class="health-off">تأكد من رابط Worker</span></div>`;
  }
}

// ---------------- Actions: Generate Script ----------------
function loadEinsteinDemo() {
  const demo = {
    id: `demo_${Date.now()}`,
    title: "النظرية النسبية الخاصة لأينشتاين",
    style: "kinetic-promo",
    status: "draft",
    created_at: Date.now(),
    hooks: ["ليه الوقت بيتغير لما تتحرك بسرعة؟", "سرعة الضوء هي القانون الوحيد اللي مبيتغيرش"],
    scene_json: normalizeSceneLocal({
      meta: { title: "النظرية النسبية الخاصة لأينشتاين", style: "kinetic-promo", aspect_ratio: state.aspect, duration_sec: 15, dialect: "eg", archetype: "teach" },
      scenes: [
        { id: "s1", start_sec: 0, end_sec: 4, speaker: "host", headline: "ليه الوقت بيتغير لما تتحرك بسرعة؟", narration: "أينشتاين قال إن الزمن مش ثابت لكل الناس زي ما كنا فاكرين", visual_type: "clocks" },
        { id: "s2", start_sec: 4, end_sec: 8, speaker: "host", headline: "سرعة الضوء ثابتة للجميع", narration: "مهما جريت بسرعة، شعاع الضوء دايماً بيمشي بنفس السرعة الثابتة", visual_type: "light" },
        { id: "s3", start_sec: 8, end_sec: 12, speaker: "host", headline: "المعادلة اللي غيرت الفيزياء", narration: "الكتلة والطاقة وجهين لعملة واحدة عبر معادلة أينشتاين الشهيرة", visual_type: "formula" },
        { id: "s4", start_sec: 12, end_sec: 15, speaker: "host", headline: "الزمن نفسه بقى نسبي", narration: "كل ما سرعتك تقرب للضوء، ساعتك بتتأخر أكتر مقارنة بالأرض", visual_type: "bars" },
      ],
    }),
  };
  state.project = demo;
  upsertHistory(demo);
  renderScenesTab();
  switchTab("script");
  showToast("تم تحميل نموذج النسبية الجاهز للريندر");
}

async function generateScript() {
  const input = $("topicInput").value.trim();
  if (!input) return showToast("اكتب فكرة الفيديو أو السكريبت الأول");
  if (!state.workerUrl) {
    showToast("رابط Worker غير مضبوط — تم فتح نموذج تجريبي");
    return loadEinsteinDemo();
  }

  const btn = $("btnGenerateScript");
  btn.disabled = true;
  const orig = btn.innerHTML;
  btn.innerHTML = "<span>جارٍ توليد السكريبت...</span>";

  try {
    const durNum = Number(state.duration) || 30;
    if (durNum >= 600 && state.mode === "idea") {
      btn.innerHTML = "<span>جارٍ بناء خطة فصول الوثائقي...</span>";
      const outRes = await fetch(`${state.workerUrl}/api/script-outline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, duration_sec: durNum, dialect: state.dialect,
        media_mode: state.mediaMode || "auto", style: state.style }),
      });
      const outJson = await outRes.json();
      if (!outRes.ok || !outJson.ok) throw new Error(outJson.error || `HTTP ${outRes.status}`);
      const chapters = outJson.chapters || [];
      const merged = [];
      const coveredPoints = [];
      const openLoops = [];
      let cursor = 0;
      for (let i = 0; i < chapters.length; i++) {
        const ch = chapters[i];
        btn.innerHTML = `<span>جارٍ توليد الفصل ${i + 1} من ${chapters.length}...</span>`;
        showToast(`توليد الفصل ${i + 1}/${chapters.length}: ${ch.title}`);
        const chRes = await fetch(`${state.workerUrl}/api/script-chapter`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: outJson.title || input,
            chapter: ch,
            covered_points: coveredPoints,
            open_loops: openLoops,
            dialect: state.dialect,
            style: state.style,
          }),
        });
        const chJson = await chRes.json();
        if (!chRes.ok || !chJson.ok) throw new Error(chJson.error || `فشل الفصل ${i + 1}`);
        if (Array.isArray(chJson.covered_points)) coveredPoints.push(...chJson.covered_points);
        if (chJson.open_loop_out) openLoops.push(chJson.open_loop_out);
        if (ch.title) coveredPoints.push(ch.title);
        (chJson.scenes || []).forEach((s, si) => {
          const segDur = Math.max(2, (Number(s.end_sec) || 6) - (Number(s.start_sec) || 0));
          merged.push({ ...s, id: `ch${i + 1}_s${si + 1}`, chapter_index: i + 1, chapter_title: ch.title, start_sec: Number(cursor.toFixed(2)), end_sec: Number((cursor + segDur).toFixed(2)) });
          cursor += segDur;
        });
      }
      const docScene = normalizeSceneLocal({
        meta: { title: outJson.title || input.slice(0, 48), style: state.style, aspect_ratio: state.aspect, duration_sec: Math.ceil(cursor), dialect: state.dialect, archetype: state.archetype, mode: "documentary_longform" },
        scenes: merged,
      }, input.slice(0, 48));
      const docProj = { id: `doc_${Date.now()}`, title: docScene.meta.title, style: docScene.meta.style, status: "draft", created_at: Date.now(), hooks: [], scene_json: docScene, chat_history: [] };
      state.project = docProj;
      upsertHistory(docProj);
      renderScenesTab();
      switchTab("script");
      showToast(`اكتمل الوثائقي: ${chapters.length} فصول / ${merged.length} مشاهد!`);
      return;
    }

    const res = await fetch(`${state.workerUrl}/api/script`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: state.mode,
        input,
        platform: state.platform,
        style: state.style,
        custom_style: $("customStyleInput")?.value || "",
        dialect: state.dialect,
        archetype: state.archetype,
        duration_sec: Number(state.duration) || 30,
        aspect_ratio: state.aspect,
        fps: Number(state.fps) || 30,
        music_mood: state.mood,
        rhythm: state.rhythm,
        auto_mix_styles: state.autoMixStyles,
        multi_speaker: Boolean((STYLES_CATALOG.find((s) => s.id === state.style) || {}).multiSpeaker),
        cast_preset: state.castPreset,
        cast: state.cast,
        brand_preset: state.brand,
        custom_brand: $("customBrandInput")?.value || "",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);

    const data = json.data || {};
    const scene_json = normalizeSceneLocal(data, input.slice(0, 48));
    if (!scene_json.scenes || scene_json.scenes.length === 0) {
      throw new Error("الخادم رجّع 0 مشاهد — اضغط توليد السكريبت مرة تانية");
    }
    const proj = {
      id: `proj_${Date.now()}`,
      title: scene_json.meta.title,
      style: scene_json.meta.style,
      status: "draft",
      created_at: Date.now(),
      hooks: data.hooks || [],
      scene_json,
    };
    state.project = proj;
    upsertHistory(proj);
    renderScenesTab();
    switchTab("script");
    showToast(`تم التوليد بنجاح (${scene_json.scenes.length} مشاهد)`);
  } catch (err) {
    showToast(`خطأ: ${err.message}`, 4500);
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
  }
}

// ---------------- Render + Live Polling ----------------
function startElapsedClock() {
  stopElapsedClock();
  state.renderStartedAt = state.renderStartedAt || Date.now();
  state.elapsedTimer = setInterval(() => {
    $("renderElapsed").textContent = formatSec((Date.now() - state.renderStartedAt) / 1000);
  }, 1000);
}
function stopElapsedClock() {
  if (state.elapsedTimer) clearInterval(state.elapsedTimer);
  state.elapsedTimer = null;
}

function renderStatusUI(s) {
  state.lastStatus = s;
  const pct = Math.max(0, Math.min(100, Number(s.progress_percent) || 0));
  $("renderPct").textContent = `${pct}%`;
  const bar = $("renderBar");
  bar.style.width = `${pct}%`;
  bar.classList.toggle("failed", s.conclusion === "failure");

  $("renderStatusLabel").textContent =
    s.status === "completed" && s.conclusion === "success" ? "اكتمل الريندر بنجاح 🎉"
      : s.conclusion === "failure" ? "توقف الريندر بسبب خطأ"
        : s.status === "in_progress" ? "جارٍ الريندر الآن..."
          : "في الانتظار...";

  $("renderStepText").textContent = s.current_step_ar || "—";
  $("renderDot").classList.toggle("hidden", s.status === "completed");

  const errBox = $("renderErrorBox");
  if (s.conclusion === "failure") {
    errBox.textContent = s.error_summary || `حدث خطأ في خطوة: ${s.failed_step_ar || "غير معروف"}`;
    errBox.classList.remove("hidden");
  } else {
    errBox.classList.add("hidden");
  }

  const ghLink = $("ghRunLink");
  if (s.html_url) {
    ghLink.href = s.html_url;
    ghLink.classList.remove("hidden");
  }

  const steps = Array.isArray(s.steps) ? s.steps : [];
  $("stepsChecklist").innerHTML = steps.map((st) => {
    const cls = st.conclusion === "failure" ? "failure"
      : st.conclusion === "success" ? "success"
        : st.conclusion === "skipped" ? "skipped"
          : st.status === "in_progress" ? "in_progress" : "";
    const icon = cls === "success" ? "✓" : cls === "failure" ? "✕" : cls === "in_progress" ? "●" : "○";
    return `<div class="step-row ${cls}"><span>${escapeHtml(st.label_ar || st.name)}</span><span>${icon}</span></div>`;
  }).join("");

  if (s.status === "completed" && s.conclusion === "success" && (s.download_mp4_url || s.download_url)) {
    showVideoResult(s);
    if (state.project) {
      state.project.status = "completed";
      state.project.job_id = s.job_id;
      state.project.download_mp4_url = s.download_mp4_url;
      state.project.download_url = s.download_url;
      state.project.artifact_size_bytes = s.artifact_size_bytes;
      upsertHistory(state.project);
    }
  } else if (s.conclusion === "failure" && state.project) {
    state.project.status = "failed";
    upsertHistory(state.project);
  }
}

function showVideoResult(s) {
  $("videoResultCard").classList.remove("hidden");
  $("reviewChatCard").classList.remove("hidden");
  renderReviewChat();
  const mp4Url = s.download_mp4_url || null;
  const zipUrl = s.download_url || null;
  const player = $("videoPlayer");
  if (mp4Url) {
    player.src = `${mp4Url}${mp4Url.includes("?") ? "&" : "?"}inline=1`;
    $("directMp4Link").href = mp4Url;
    $("directMp4Link").classList.remove("hidden");
  }
  if (zipUrl) {
    $("zipFallbackLink").href = zipUrl;
    $("zipFallbackLink").classList.remove("hidden");
  }
  if (s.artifact_size_bytes) {
    $("videoMetaInfo").textContent = `الحجم التقريبي: ${(s.artifact_size_bytes / (1024 * 1024)).toFixed(1)} MB · MP4 جاهز`;
  }
}

async function downloadMp4Reliable() {
  const s = state.lastStatus || state.project || {};
  const mp4Url = s.download_mp4_url;
  const zipUrl = s.download_url;
  const jobId = s.job_id || "video";
  const btn = $("btnDownloadMp4");
  const hint = $("downloadHint");

  if (!mp4Url && !zipUrl) return showToast("لا يوجد ملف جاهز للتحميل بعد");

  btn.disabled = true;
  btn.innerHTML = "<span>جارٍ تجهيز الملف للحفظ...</span>";
  hint.classList.add("hidden");

  try {
    if (mp4Url) {
      const res = await fetch(mp4Url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `studioflow-${jobId}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
      showToast("بدأ تحميل الفيديو (MP4) ✓");
      return;
    }
    throw new Error("MP4 endpoint unavailable");
  } catch (err) {
    // Reliable Android fallback: open direct link with Content-Disposition: attachment
    hint.textContent = "إذا لم يبدأ الحفظ تلقائياً على متصفحك، اضغط «رابط تحميل مباشر (MP4)» بالأسفل.";
    hint.classList.remove("hidden");
    if (mp4Url) window.location.href = mp4Url;
    else if (zipUrl) window.location.href = zipUrl;
  } finally {
    btn.disabled = false;
    btn.innerHTML = "<span>⬇ تحميل الفيديو (MP4)</span>";
  }
}

async function pollStatusOnce() {
  if (!state.workerUrl || !state.activeJobId) return;
  try {
    const sinceQ = state.dispatchedAt ? `&since=${encodeURIComponent(state.dispatchedAt)}` : "";
    const res = await fetch(`${state.workerUrl}/api/status?job_id=${encodeURIComponent(state.activeJobId)}${sinceQ}`);
    const data = await res.json();
    if (res.ok && data.ok) {
      renderStatusUI(data);
      if (data.status === "completed") {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
        stopElapsedClock();
        localStorage.removeItem(STORAGE_KEYS.activeJob);
      }
    }
  } catch { /* silent retry */ }
}

function startPolling(jobId) {
  state.activeJobId = jobId;
  state.renderStartedAt = Date.now();
  localStorage.setItem(STORAGE_KEYS.activeJob, jobId);
  clearInterval(state.pollTimer);
  startElapsedClock();
  $("renderDot").classList.remove("hidden");
  pollStatusOnce();
  state.pollTimer = setInterval(pollStatusOnce, 5000);
}

async function startRender() {
  if (!state.project?.scene_json) return showToast("أنشئ السكريبت الأول");
  if (!state.workerUrl) return showToast("اضبط رابط Cloudflare Worker في الإعدادات أولاً");

  const btn = $("btnStartRender");
  btn.disabled = true;
  try {
    const res = await fetch(`${state.workerUrl}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scene_json: state.project.scene_json,
        style: state.project.scene_json.meta?.style || state.style,
        dry_run: $("dryRunCheck").checked,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);

    $("videoResultCard").classList.add("hidden");
    renderStatusUI({
      job_id: data.job_id,
      status: "queued",
      progress_percent: 5,
      current_step_ar: "تم إرسال المهمة لـ GitHub Actions...",
      steps: [],
    });
    switchTab("render");
    state.dispatchedAt = data.dispatched_at || new Date().toISOString();
    localStorage.setItem("sf_v5_dispatched_at", state.dispatchedAt);
    const pv = document.querySelector("video"); if (pv) { pv.pause(); pv.removeAttribute("src"); pv.load(); }
    startPolling(data.job_id);
    showToast("بدأ الريندر — تابع التقدم لحظة بلحظة");
  } catch (err) {
    showToast(`تعذر بدء الريندر: ${err.message}`, 4500);
  } finally {
    btn.disabled = false;
  }
}

// ---------------- Boot ----------------
function init() {
  renderStyleGrid();
  Object.keys(DROPDOWN_CONFIGS).forEach(renderCustomDropdown);
  loadHistory();

  // Tabs
  document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.goto)));

  // Mode toggle
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
      $("inputLabel").textContent = state.mode === "script" ? "الصق السكريبت الجاهز هنا" : "اشرح فكرة الفيديو أو الموضوع";
    });
  });

  // Quick topic chips
  document.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", () => {
      $("topicInput").value = c.dataset.sample;
      showToast("تم نسخ المثال — اضغط توليد السكريبت");
    });
  });

  // Accordion
  $("advToggle").addEventListener("click", () => {
    const acc = $("advToggle").closest(".accordion");
    const open = acc.classList.toggle("open");
    $("advBody").classList.toggle("hidden", !open);
    $("advToggle").setAttribute("aria-expanded", String(open));
  });

  // Buttons
  $("btnGenerateScript").addEventListener("click", generateScript);
  $("btnQuickDemo").addEventListener("click", loadEinsteinDemo);
  $("btnStartRender").addEventListener("click", startRender);
  $("btnRefreshStatus").addEventListener("click", pollStatusOnce);
  $("btnDownloadMp4").addEventListener("click", downloadMp4Reliable);
  if ($("btnReviseAndRerender")) $("btnReviseAndRerender").addEventListener("click", reviseAndRerender);

  // Scenes Card / JSON switch
  $("viewCardsBtn").addEventListener("click", () => {
    $("viewCardsBtn").classList.add("active");
    $("viewJsonBtn").classList.remove("active");
    $("scenesList").classList.remove("hidden");
    $("jsonEditorWrap").classList.add("hidden");
  });
  $("viewJsonBtn").addEventListener("click", () => {
    $("viewJsonBtn").classList.add("active");
    $("viewCardsBtn").classList.remove("active");
    $("jsonEditorWrap").classList.remove("hidden");
    $("scenesList").classList.add("hidden");
  });
  $("btnApplyJson").addEventListener("click", () => {
    try {
      const parsed = JSON.parse($("sceneJsonEditor").value);
      state.project.scene_json = normalizeSceneLocal(parsed, state.project.title);
      renderScenesTab();
      upsertHistory(state.project);
      showToast("تم حفظ تعديلات JSON");
    } catch (err) {
      showToast(`JSON غير صالح: ${err.message}`);
    }
  });
  $("btnAddScene").addEventListener("click", () => {
    if (!state.project) return loadEinsteinDemo();
    const sc = state.project.scene_json.scenes;
    const lastEnd = sc.length ? Number(sc[sc.length - 1].end_sec) : 0;
    sc.push({
      id: `s${sc.length + 1}`,
      start_sec: lastEnd,
      end_sec: lastEnd + 4,
      speaker: "host",
      headline: "عنوان المشهد الجديد",
      narration: "اكتب التعليق الصوتي للمشهد هنا",
      visual_type: ["clocks", "light", "formula", "bars"][sc.length % 4],
    });
    state.project.scene_json = normalizeSceneLocal(state.project.scene_json, state.project.title);
    renderScenesTab();
    upsertHistory(state.project);
  });

  // History clear
  $("btnClearHistory").addEventListener("click", () => {
    state.history = [];
    saveHistory();
    showToast("تم مسح السجل");
  });

  // Worker settings
  $("workerUrlInput").value = state.workerUrl;
  $("btnSaveWorker").addEventListener("click", () => {
    state.workerUrl = $("workerUrlInput").value.trim().replace(/\/$/, "");
    localStorage.setItem(STORAGE_KEYS.workerUrl, state.workerUrl);
    checkHealth();
    showToast("تم حفظ رابط الـ Worker");
  });

  checkHealth();

  // Resume active render job if refreshed
  const savedJob = localStorage.getItem(STORAGE_KEYS.activeJob);
  if (savedJob && state.workerUrl) {
    startPolling(savedJob);
  }

  // Register PWA Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}


// ---------------- Post-Render Review & Fix Chat (v5) ----------------
function renderReviewChat() {
  const log = $("reviewChatLog");
  if (!log) return;
  const msgs = Array.isArray(state.project?.chat_history) ? state.project.chat_history : [];
  if (msgs.length === 0) {
    log.innerHTML = `<div class="chat-bubble ai">شاهد الفيديو واكتب أي تعديل (سرعة، تبسيط جملة، تغيير رسم، حذف نص) وسأعدّل المشهد المستهدف فقط وأعيد الريندر!</div>`;
    return;
  }
  log.innerHTML = msgs.map((m) => `
    <div class="chat-bubble ${m.role === "user" ? "user" : "ai"}">
      <div>${escapeHtml(m.text)}</div>
      ${m.changed_ids?.length ? `<small>المشاهد المعدّلة: ${escapeHtml(m.changed_ids.join("، "))}</small>` : ""}
    </div>
  `).join("");
  log.scrollTop = log.scrollHeight;
}

async function reviseAndRerender() {
  if (!state.project?.scene_json) return showToast("لا يوجد مشروع مفتوح");
  if (!state.workerUrl) return showToast("اضبط رابط الـ Worker في الإعدادات");
  const inp = $("reviewFeedbackInput");
  const feedback = inp.value.trim();
  if (!feedback) return showToast("اكتب التعديل المطلوب الأول");

  const btn = $("btnReviseAndRerender");
  btn.disabled = true;
  btn.innerHTML = "<span>جارٍ تحليل التعديل وإصلاح المشاهد...</span>";

  state.project.chat_history = Array.isArray(state.project.chat_history) ? state.project.chat_history : [];
  state.project.chat_history.push({ role: "user", text: feedback, ts: Date.now() });
  renderReviewChat();
  inp.value = "";

  try {
    const res = await fetch(`${state.workerUrl}/api/revise`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scene_json: state.project.scene_json,
        feedback,
        chat_history: state.project.chat_history.slice(-6),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);

    state.project.scene_json = normalizeSceneLocal(json.scene_json, state.project.title);
    state.project.chat_history.push({
      role: "ai",
      text: json.reply_ar || "تم التعديل وجارٍ إعادة الريندر...",
      changed_ids: json.changed_scene_ids || [],
      ts: Date.now(),
    });
    upsertHistory(state.project);
    renderScenesTab();
    renderReviewChat();
    showToast(`تم تعديل ${(json.changed_scene_ids || []).length} مشهد — جارٍ إعادة الريندر`);
    await startRender();
  } catch (err) {
    state.project.chat_history.push({ role: "ai", text: `تعذر التعديل: ${err.message}`, ts: Date.now() });
    renderReviewChat();
    showToast(`خطأ: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = "<span>✨ إصلاح وإعادة الرندر</span>";
  }
}

document.addEventListener("DOMContentLoaded", init);


// v7.0 Master Director — Live Active Skills Stack transparency
const DIRECTOR_PLATFORM_SKILLS = {
  youtube: { label: "YouTube (16:9)", extra: ["shot-composition", "soundtrack", "color-motion", "caption-animation"] },
  youtube_shorts: { label: "Shorts (9:16)", extra: ["beat-sync-editing", "kinetic-typography", "caption-animation", "dramatic-sfx"] },
  tiktok: { label: "TikTok (9:16)", extra: ["beat-sync-editing", "kinetic-typography", "caption-animation", "dramatic-sfx"] },
  instagram_reels: { label: "Reels (9:16)", extra: ["shot-composition", "kinetic-typography", "caption-animation", "color-motion"] },
  instagram_feed: { label: "IG Feed (4:5)", extra: ["shot-composition", "color-motion", "caption-animation"] },
  facebook_reels: { label: "FB Reels (9:16)", extra: ["shot-composition", "kinetic-typography", "caption-animation", "color-motion"] },
  facebook_feed: { label: "FB Feed (4:5)", extra: ["shot-composition", "color-motion", "caption-animation"] },
  linkedin: { label: "LinkedIn (4:5)", extra: ["shot-composition", "chart-animation", "caption-animation"] },
  x_twitter: { label: "X (16:9)", extra: ["kinetic-typography", "caption-animation", "soundtrack"] },
};
const DIRECTOR_STYLE_SKILLS = {
  documentary: ["vox-explainer", "archival-ken-burns", "map-animation", "soundtrack", "dramatic-sfx", "voice-director"],
  "vox-map": ["vox-explainer", "map-animation", "archival-ken-burns", "soundtrack", "dramatic-sfx", "voice-director"],
  "data-race": ["chart-animation", "kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "voice-director"],
  "swiss-editorial": ["chart-animation", "kinetic-typography", "color-motion", "soundtrack", "voice-director"],
  whiteboard: ["whiteboard-animation", "kinetic-typography", "soundtrack", "dramatic-sfx", "voice-director"],
  stickman: ["whiteboard-animation", "beat-sync-editing", "soundtrack", "dramatic-sfx", "voice-director"],
  "8bit": ["kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "voice-director"],
  "dark-comedy": ["kinetic-typography", "beat-sync-editing", "soundtrack", "dramatic-sfx", "voice-director"],
  "chat-story": ["beat-sync-editing", "soundtrack", "dramatic-sfx", "caption-animation", "voice-director"],
  "podcast-studio": ["shot-composition", "color-motion", "soundtrack", "dramatic-sfx", "voice-director"],
  "debate-clash": ["shot-composition", "beat-sync-editing", "soundtrack", "dramatic-sfx", "voice-director"],
  "kinetic-promo": ["kinetic-typography", "beat-sync-editing", "color-motion", "soundtrack", "dramatic-sfx", "voice-director"],
  "apple-launch": ["kinetic-typography", "color-motion", "soundtrack", "dramatic-sfx", "voice-director"],
  shotcraft: ["kinetic-typography", "beat-sync-editing", "color-motion", "soundtrack", "dramatic-sfx", "voice-director"],
};
function renderActiveDirectorSkills() {
  const wrap = document.getElementById("activeSkillsChips");
  const meta = document.getElementById("directorSkillsMeta");
  if (!wrap) return;
  const platKey = String(state.platform || "instagram_reels").toLowerCase().replace(/[\s-]+/g, "_");
  const plat = DIRECTOR_PLATFORM_SKILLS[platKey] || DIRECTOR_PLATFORM_SKILLS.instagram_reels;
  const stId = String(state.style || "documentary").toLowerCase();
  const stSkills = DIRECTOR_STYLE_SKILLS[stId] || ["kinetic-typography", "soundtrack", "caption-animation", "voice-director"];
  const chips = [
    { id: "master-director", cls: "director", label: "master-director" },
    { id: platKey, cls: "platform", label: plat.label },
    { id: stId, cls: "style", label: stId },
    ...Array.from(new Set([...stSkills, ...plat.extra])).map((id) => ({ id, cls: "", label: id })),
  ];
  wrap.innerHTML = chips.map((c) => `<span class="director-skill-chip ${c.cls}">${c.label}</span>`).join("");
  if (meta) meta.textContent = `${chips.length} مهارة تنفيذية مفعّلة`;
}

if (typeof document !== 'undefined') { document.addEventListener('DOMContentLoaded', () => setTimeout(renderActiveDirectorSkills, 80)); }


// v8.0 Resources from Archive config wired end-to-end
function getArchiveResourcesConfig() {
  const enEl = document.getElementById("archiveEnabled");
  const phEl = document.getElementById("archivePhotos");
  const vdEl = document.getElementById("archiveVideos");
  const enabled = enEl ? Boolean(enEl.checked) : true;
  const include_photos = phEl ? Boolean(phEl.checked) : true;
  const include_videos = vdEl ? Boolean(vdEl.checked) : true;
  return { enabled, include_photos, include_videos };
}
function bindArchiveResourceToggles() {
  const enEl = document.getElementById("archiveEnabled");
  const sub = document.getElementById("archiveSubToggles");
  if (!enEl || !sub) return;
  const sync = () => {
    sub.classList.toggle("hidden", !enEl.checked);
    state.archive_resources = getArchiveResourcesConfig();
  };
  enEl.addEventListener("change", sync);
  document.getElementById("archivePhotos")?.addEventListener("change", sync);
  document.getElementById("archiveVideos")?.addEventListener("change", sync);
  sync();
}
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => setTimeout(bindArchiveResourceToggles, 60));
}
