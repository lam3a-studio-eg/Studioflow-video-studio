# Scripting 8-Bit Explainer Videos

## Quick Start

Produce a three-part deliverable: **Hook + Script + Shot List**. Start with this template:

```text
TITLE: What Happens When You Get Stabbed?
RUNTIME: 3:30–4:30
HOOK (0:00–0:15): "In the next 10 seconds, your body will make 1,000 decisions you never knew about. Here's all of them."
STRUCTURE: Timeline (seconds → minutes → hours → days → weeks)
VISUAL STYLE: 16-color palette, 320x180 pixel canvas, side-view "cutaway" body, chiptune score, text-box narration option
```

Then write the script in two columns (`NARRATION | VISUAL`) and number every shot.

## Workflow

1. **Step 1:** Define the premise as a "what happens when..." question with a clear start trigger
2. **Step 2:** Choose the timeline spine (seconds/minutes/hours/days/weeks)
3. **Step 3:** Research the real physiology and list 6–10 key events in order
4. **Step 4:** Write the hook (first 15 seconds)
5. **Step 5:** Draft narration in short, punchy lines (max 15 words each)
6. **Step 6:** Pair every narration beat with a pixel-art visual
7. **Step 7:** Add one "metaphor visual" per complex concept
8. **Step 8:** Add the 8-bit design spec (palette, resolution, sprites, music cues)
9. **Step 9:** Write the ending (the outcome plus a human or wonder beat)
10. **Step 10:** Run the accuracy and tone check

## Step 1: Premise

Frame it as a single moment followed by a cascade. Strong premises have a clear trigger (stabbed, broke a bone, stopped sleeping, ate a ghost pepper) and a body-wide response.

## Step 2: Timeline Spine

Default structure, adjust to the topic:

| Phase | Time Window | Focus |
| --- | --- | --- |
| Impact | 0–10 sec | Immediate nervous and mechanical response |
| Emergency | 10 sec–5 min | Reflexes, hormones, circulation changes |
| Stabilization | 5 min–1 hr | Clotting, immune alarm, medical intervention |
| Repair | 1 hr–days | Inflammation, cell rebuild |
| Recovery | Days–months | Scarring, remodeling, long-term effects |

## Step 3: Research

Pull from reliable sources (medical textbooks, PubMed reviews, Mayo Clinic, Khan Academy Medicine). List events as cause → effect chains. Every claim must be verifiable.

## Step 4: The Hook

Use one of these formulas:

- **Countdown:** "You have 10 seconds. Here's what your body does with them."
- **Impossible scale:** "Your body is about to launch a war with 100 billion soldiers."
- **Direct question:** "Why does a tiny cut make your whole body panic?"

## Step 5: Narration Style

- Second person ("your body," "you")
- Present tense for immediacy
- One idea per line
- Conversational with dry humor, never mocking victims
- Name the mechanism once, then explain it in plain language

## Step 6: Shot Format

```text
SHOT 07 | 0:42–0:50
NARRATION: "Platelets rush in. They're tiny cell fragments, and they stick to the torn vessel wall like scrap metal to a magnet."
VISUAL: Zoom into blood vessel cross-section. Red tube, gap in wall. Yellow pixel blobs (platelets) fly in from left, snap into the gap, form a mesh. Counter in corner: "PLATELETS: 0 → 4,000".
SFX: Rising 3-note chiptune arpeggio per cluster
```

## 8-Bit Design Spec

Include this block in every deliverable:

- **Resolution:** 320x180 (16:9), upscaled with nearest-neighbor
- **Palette:** 16 colors max. Suggested: skin tones (2), red tones (3: bright, dark, deep), blue/purple for veins, yellow for platelets/signals, white for neurons/pain flash, black outline, 2 background grays
- **Characters:** 32x32 sprite "patient," plus cell sprites at 8x8
- **Camera moves:** Cutaway (zoom into the body), scroll (follow blood flow), split-screen (organ vs. whole body)
- **UI elements:** Timer bar, "HP" bar for blood volume, labeled arrows, retro text boxes
- **Music:** Tempo ramps with urgency. 140 BPM during the emergency, drops to 80 BPM during recovery
- **Transitions:** Pixel dissolve, screen-wipe, "LEVEL UP" style card for each time phase

## Examples

### Example 1

**Input:** "8bit video on what happens when you get a paper cut"

**Output:**

- **TITLE:** Why Paper Cuts Hurt SO Much
- **HOOK:** "A paper cut is the smallest wound you'll ever get, and somehow the most annoying. Here's the science of why."
- **SPINE:** 0–1 sec (pain) → 1 min (clotting) → 24 hr (repair) → 1 week (healed)
- **KEY BEAT:** Pain receptors (nociceptors) are packed densely in fingertips. Paper cuts are shallow, so they open nerve endings without bleeding enough to form a protective clot quickly.
- **VISUAL METAPHOR:** Fingertip as a dense pixel "minefield" of yellow dots. The paper edge slices through and every dot flashes.

### Example 2

**Input:** "8bit video on what happens when you don't sleep for 72 hours"

**Output:**

- **TITLE:** 72 Hours Without Sleep
- **SPINE:** Hour 24 → 36 → 48 → 72
- **LEVEL CARDS:** "HOUR 24: Cognitive dip", "HOUR 48: Microsleeps", "HOUR 72: Hallucinations"
- **KEY VISUAL:** Brain sprite with a "BATTERY" meter draining, adenosine molecules (pink pixels) piling up in the corners

### Example 3 (Shot excerpt for "stabbed")

```text
SHOT 03 | 0:15–0:24
NARRATION: "Your brain gets the pain signal in under a second, but the scariest part is what's happening inside: blood is escaping."
VISUAL: Torso cutaway. Red pixels leak out of a gap in a vessel. HP bar in corner begins to drain slowly.
SFX: Heartbeat bass pulse, 2 beats per second
```

## Best Practices

- **One concept per shot.** If a shot needs two sentences of explanation, split it.
- **Visual first.** Design what viewers see before polishing the words. The pixel art should teach even on mute.
- **Use game logic.** HP bars, XP, level-up cards, and inventory screens make abstract biology feel intuitive.
- **Escalate then resolve.** Tension peaks mid-video; end on recovery or a "wow" fact.
- **Anchor with scale.** Numbers like "5 liters of blood," "100 billion cells" give instant context.
- **End with a payoff line.** Example: "Your body just fixed itself without asking permission."
- **Sensitive topics:** Stay clinical and educational. No gore. Use abstract pixel red, not realistic detail. End with real-world safety info when relevant (e.g., "Apply pressure and call emergency services").

## Common Pitfalls

- **Jargon dumps.** Don't stack terms like "thrombocytes, fibrinogen, and hemostasis" in a single line. Name one, explain it, move on.
- **Static visuals.** A talking-head sprite for 20 seconds loses viewers. Something should move every 2–3 seconds.
- **Inaccurate simplification.** Simplify mechanisms, don't invent them. If unsure, cut the claim.
- **Too many colors.** Breaking the 16-color rule destroys the retro look.
- **Overlong runtime.** Above 5 minutes, retention drops. Cut weakest beats first.
- **Gratuitous violence.** The goal is wonder and understanding, not shock.
- **Forgetting the hook.** If the first 15 seconds don't promise something specific, viewers leave.
- **Missing sources.** Always list 3–5 sources in the video description.

## Final Check Before Delivering

- [ ] Does the hook make a specific promise?
- [ ] Does every shot have both narration and a visual?
- [ ] Is every medical or scientific claim verifiable?
- [ ] Does the palette and resolution spec appear in the deliverable?
- [ ] Is there a clear ending beat?
