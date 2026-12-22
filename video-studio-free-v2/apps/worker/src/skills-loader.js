import { resolveExecutableStack, REGISTRY_RECIPE_COUNTS } from "./skill-runtime.js";
export { resolveExecutableStack, REGISTRY_RECIPE_COUNTS };

/**
 * Lean Skill & Style Registry loader for Cloudflare Worker.
 * Keeps LLM context lean by selecting only the relevant individual rules
 * for the requested platform + style + mode (no 100-skill cap!).
 */

export const PLATFORM_ROUTING = {
  youtube: [
    "yt-script",
    "yt-package",
    "yt-chapters",
    "yt-seo",
    "yt-retention",
    "yt-shorts",
    "yt-viral",
    "yt-audit",
    "yt-edit",
    "yt-plan",
    "yt-comment",
  ],
  instagram: [
    "ig-reel",
    "ig-caption",
    "ig-human",
    "ig-story",
    "ig-carousel",
    "ig-viral",
    "ig-repurpose",
    "ig-audit",
    "ig-plan",
    "ig-profile",
    "ig-comment",
    "ig-reply",
    "ig-dm",
  ],
  tiktok: ["short-form-video", "ig-reel", "ig-human", "caption-animation"],
  linkedin: ["data-report", "animated-chart", "explainer-video", "swiss-user-research"],
  general: ["explainer-video", "short-form-video", "motion-art-direction"],
};

export const STYLE_CATALOG = [
  { id: "8bit", name_ar: "8-bit طبي / علمي", name_en: "8-bit Medical/Science Explainer", skills: ["8-bit-orbit-video-template", "explainer-video"], default_bpm: 128 },
  { id: "dark-comedy", name_ar: "كوميديا مصرية دارك-كوميك", name_en: "Dark-Comic Egyptian Comedy", skills: ["short-form-video", "caption-animation", "soundtrack"], default_bpm: 116 },
  { id: "vox-map", name_ar: "خرائط فوكس وثائقية", name_en: "Vox Map Explainer", skills: ["vox-explainer", "map-animation"], default_bpm: 98 },
  { id: "documentary", name_ar: "ميني-دوكيومنتري 2D", name_en: "2D Mini-Documentary", skills: ["explainer-video", "photo-slideshow", "shot-composition"], default_bpm: 88 },
  { id: "data-race", name_ar: "سباق بيانات / إنفوجرافيك متحرك", name_en: "Bar Chart Race / Data Report", skills: ["chart-animation", "animated-chart", "frame-data-chart-nyt"], default_bpm: 112 },
  { id: "kinetic-promo", name_ar: "برومو حركي / إطلاق منتج", name_en: "Kinetic Promo / Product Launch", skills: ["kinetic-typography", "launch-video", "ad-creative-video"], default_bpm: 124 },
  { id: "chat-story", name_ar: "قصة شات / رسائل", name_en: "Chat Story / Fake Text", skills: ["text-message-animation", "chat-motion-overlay"], default_bpm: 100 },
  { id: "whiteboard", name_ar: "سبورة بيضاء رسم حي", name_en: "Whiteboard Draw-On", skills: ["whiteboard-animation", "diagram-animation", "svg-animation"], default_bpm: 96 },
  { id: "apple-launch", name_ar: "إطلاق ستايل Apple / موكاب 3D", name_en: "Apple Launch / 3D Device Mockup", skills: ["apple-launch-film", "mockup-device-3d"], default_bpm: 108 },
  { id: "manim-math", name_ar: "Manim رياضيات وعلوم", name_en: "Manim Math/Science", skills: ["manim", "diagram-animation"], default_bpm: 90 },
  { id: "audiogram", name_ar: "أوديوغرام بودكاست", name_en: "Podcast Audiogram", skills: ["audiogram", "caption-animation"], default_bpm: 92 },
  { id: "swiss-editorial", name_ar: "تحريري سويسري / أبحاث", name_en: "Swiss Editorial Research", skills: ["swiss-user-research", "digits-fintech-swiss", "field-notes-report"], default_bpm: 94 },
  { id: "stickman", name_ar: "إكسبلينر Stickman", name_en: "Stickman Explainer", skills: ["javascript-animation", "explainer-video"], default_bpm: 110 },
  { id: "shotcraft", name_ar: "فيديو منتجات Shotcraft", name_en: "Product Video Shotcraft", skills: ["video-shotcraft", "product-demo-video", "beat-sync-editing"], default_bpm: 122 },
  { id: "custom", name_ar: "ستايل مخصص", name_en: "Custom Style", skills: ["creative-director", "motion-art-direction"], default_bpm: 110 },
];

const CORE_RULES = {
  youtube: [
    "YouTube packaging: title and thumbnail must complement each other without repeating the same words.",
    "Include chapter timestamps starting at 00:00 and an opening 0-15s retention bridge.",
    "Score Arabic hooks manually against curiosity-gap and stakes rubric.",
  ],
  instagram: [
    "Reels hook must stop scroll within 1.5-3 seconds inside 9:16 safe area (top 140px, bottom 320px).",
    "Caption survives '... more' fold with max 3 targeted hashtags and human Egyptian/Arabic tone.",
    "Strip AI slop phrases, em-dash spam, and generic endings.",
  ],
  tiktok: [
    "Pattern interrupt every 2-4 seconds; design final line to loop seamlessly into line 1.",
  ],
  linkedin: [
    "Open with a sharp insight or contrast, avoid hype, end with a thoughtful question.",
  ],
  general: [
    "Visual-first beats, one concept per shot, strong ending payoff.",
  ],
  "8bit": [
    "16-color max palette, 320x180 pixel grid cutaway logic, HP/XP/timer game UI.",
    "Use timeline spine (Impact -> Emergency -> Stabilization -> Repair -> Recovery).",
  ],
  "dark-comedy": [
    "Escalating comedic beats, expressive avatar reaction changes, punchline sound cues (vine_boom, boing, sad_trombone).",
  ],
  "vox-map": [
    "Paper/halftone aesthetic, bold condensed headline labels, route/pin progression, motion on twos.",
  ],
  "data-race": [
    "One clear metric per frame, smooth ranking transition beats, never invent numbers.",
  ],
  "chat-story": [
    "Short rapid bubbles, typing indicator tension beats, notification ping timing.",
  ],
};

export function selectActiveSkills({ platform = "instagram", style = "dark-comedy", mode = "idea" }) {
  const pSkills = PLATFORM_ROUTING[platform] || PLATFORM_ROUTING.general;
  const styleObj = STYLE_CATALOG.find((s) => s.id === style) || STYLE_CATALOG[1];
  const activeIds = Array.from(new Set([...pSkills.slice(0, 4), ...styleObj.skills, mode === "script" ? "ig-human" : "explainer-video"]));

  const rules = [
    ...(CORE_RULES[platform] || CORE_RULES.general),
    ...(CORE_RULES[style] || []),
  ];

  const exec = resolveExecutableStack({ platform, style });
  return {
    active_skill_ids: Array.from(new Set([...exec.activeSkills.map((s) => s.id), ...activeIds])),
    executable_skills: exec.activeSkills,
    platform_skill: exec.platformSkill,
    style_skill: exec.styleSkill,
    total_platform_skills: pSkills.length,
    registry_counts: REGISTRY_RECIPE_COUNTS,
    rules: Array.from(new Set([...exec.promptRules, ...rules])),
  };
}
