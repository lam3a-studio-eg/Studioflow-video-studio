---
name: master-director
description: Master Film Director ("المخرج") skill for StudioFlow AI v8.9. Orchestrates platform rules, style engines, visual modes, camera moves, transitions, per-scene voice emotion/speed/pauses, dynamic music curves, and synthesized SFX cues into a deterministic director_plan on scene.json.
version: 8.9.0
execution_layer: runtime_engine
runtime_modules:
  - apps/worker/src/skill-runtime.js
  - apps/worker/src/director.js
  - renderer/skill-runtime.js
  - renderer/director.js
  - renderer/voice.js
  - renderer/audio.js
  - renderer/template.html
---

# Master Director Skill (`master-director` / المخرج)

The **Master Director** is the supervisory creative and technical brain of StudioFlow AI v8.9. It sits above individual style, platform, visual, motion, voice, caption, and audio skills — combining them into one coherent, film-grade **`director_plan`** attached directly to `scene.json`.

## Core Responsibilities

1. **Skill-Stack Composition (No Single-Card Fallback)**
   - Merge the active **platform skill** (`youtube`, `youtube_shorts`, `tiktok`, `instagram_reels`, `instagram_feed`, `linkedin`, `x_twitter`), the chosen **style skill** (`documentary`, `vox-map`, `data-race`, `whiteboard`, `stickman`, `8bit`, `dark-comedy`, `chat-story`, `podcast-studio`, `debate-split`, `kinetic-promo`, `apple-launch`, `swiss-editorial`, `glassmorphism`, `manim-math`, `audiogram`, `shotcraft`, `custom`), and core **craft skills** (`vox-explainer`, `map-animation`, `archival-ken-burns`, `kinetic-typography`, `soundtrack`, `dramatic-sfx`, `beat-sync-editing`, `color-motion`, `caption-animation`, `shot-composition`, `voice-director`).
   - Record every active skill in `director_plan.active_skills[]` with `{ id, category, execution_layer, reason }` so both the frontend and renderer know *which* skills are active and *why*.

2. **Emotional Arc & Narrative Beat Mapping**
   - Assign each scene one `narrative_beat`: `hook`, `context`, `escalation`, `shock_reveal`, `climax`, `aftermath`, `reflection`, or `cta`.
   - Compute a rising/falling intensity curve (0.20–1.00) across the video so the opening grabs attention, escalation builds tension, climax peaks acoustically and visually, and aftermath/reflection breathes with space and solemnity.

3. **Scene-by-Scene Visual Mode Selection**
   - Never repeat one static dark box across every scene. Choose the strongest `visual_mode` for each scene's content and style:
     - `archival_photo` / `archival_video` — only when verified, topic- and era-relevant media passes strict anti-logo/relevance scoring (`score >= 30`).
     - `vox_map` — geographic movement, borders, invasion routes, fronts, cities, countries.
     - `timeline_ribbon` — key chronological dates, eras, multi-year progressions.
     - `dossier_clipping` — treaties, official records, archival documents, aftermath summaries.
     - `data_chart` — statistics, percentages, rankings, growth comparisons.
     - `kinetic_quote` — shocking statements, climax reveals, memorable punchlines.
     - `whiteboard_draw` — educational step-by-step explanations and diagrams.
     - `split_debate` / `podcast_stage` / `comedy_duo` / `chat_thread` — **multi-speaker styles only** (hard-blocked on solo documentary/explainer styles).
     - `pixel_8bit` / `ascii_terminal` / `keynote_hero` — style-matched hero visual engines.

4. **Dynamic Voice Direction (`voice_direction`)**
   - Direct Arabic Voice Studio per scene: `emotion` (`solemn`, `tense`, `urgent`, `sad`, `excited`, `dramatic`, `reflective`, `whisper`, `sarcastic`, `neutral`), `speed` (`0.85–1.18`), `energy`/`expr` (`0.15–1.0`), `volume_db` (`-3.0..+2.0`), `pause_before_ms`, `pause_after_ms`.
   - Documentary & historical styles lock strictly to Modern Standard Arabic (`dialect: "ms"`, `archetype: "doc"`) — zero Egyptian slang or solo-cast name leakage.

5. **Dynamic Music Curves & Synthesized SFX (`music_cue`, `sfx_cues`)**
   - Direct `audio.js` with a per-scene music envelope: `swell`, `drop_silence`, `tension_build`, `soft_bed`, `climax_peak`, or `fade_out` plus `music_gain` and `duck_under_voice`.
   - Schedule concrete timestamped SFX cues synthesized directly in PCM stereo: `boom`, `explosion`, `distant_artillery`, `whoosh`, `riser`, `heartbeat`, `typewriter`, `camera_shutter`, `paper_tear`, `glitch`, `pop`, `silence_hit`.

6. **Platform Safe Zones & Delivery Geometry**
   - `youtube` / `x_twitter` → `16:9` widescreen with chapter markers, retention pacing, and end-screen safe zone.
   - `youtube_shorts` / `tiktok` / `instagram_reels` → `9:16` vertical with UI-safe top/bottom caption clearance, 1–3s pattern-interrupt hook, fast cut cadence, and loop-friendly ending.
   - `instagram_feed` / `linkedin` → `4:5` editorial frame with balanced hierarchy and crisp lower caption margin.

## Honesty Contract

- `skills-registry/index.json` catalogs **145 JSON recipe rules** plus 1 markdown guide (`rules/styles/scripting-8-bit-explainer-videos.md`) used for prompt guidance.
- Executable runtime hooks live exclusively in `skill-runtime.js`, `director.js`, `voice.js`, `audio.js`, and `template.html` — never claim external tools are executing when they are prompt recipes.

## v8.9 Pre-Script Filmmaking Doctrine (Sent to LLM *Before* Writing)

1. **Walter Murch's Rule of Six** (strict priority order for every cut & scene):
   - **Emotion (51%)** > **Story (23%)** > **Rhythm (10%)** > **Eye-trace (7%)** > **2D Plane (5%)** > **3D Space (4%)**.
   - Never cut just because 4 seconds elapsed; cut on an emotional shift, revelation, or eye-trace handoff.
2. **Short-Form Retention Arc**:
   - `0–1.5s` Pattern-Interrupt Hook → Relatable Tension/Conflict → Concrete Visual Metaphor → Twist/Insight → Sharp Payoff/Loop.
3. **Show, Don't Tell — Mandatory Per-Scene Visual Direction**:
   - Every scene MUST define: `environment` (room, desk, lab, street, night sky, stage — NEVER blank void), `characters` & `character_action` (interacting with props or a second character — NEVER frozen waving 1 arm), `props`, `camera_shot` (`WS` | `MS` | `CU` | `ECU` | `low_angle` | `high_angle`), `lighting_mood`, `visual_metaphor`, and variable `beat_duration` (NO flat uniform 4s-4s-4s pacing!).
4. **Dialogue & Editing Rhythm**:
   - Use J-cut / L-cut audio leads (`j_cut_lead_200ms`, `l_cut_trail_350ms`), deliberate pauses before reveals (`pause_before_ms`), and dynamic pacing shifts (slow tension → rapid punchline/reveal).
5. **True Spoken Egyptian Arabic (`voice_text`) vs Visual Headline (`on_screen`)**:
   - Keep `on_screen` crisp (2–5 words).
   - Write `voice_text` strictly in natural spoken Egyptian Arabic the way Egyptians actually say it (`عشان`, `دلوقتي`, `بتاع`, `مفيش`, `إزاي`, `لأ`, `كده`, `هتلاقي`, `بيسرب`, pauses `،` / `...` / `!`) — ZERO stiff textbook MSA inside Egyptian scripts.
