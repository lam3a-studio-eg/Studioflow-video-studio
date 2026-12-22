import s8bit from "./8bit.js";
import sDarkComedy from "./dark-comedy.js";
import sVoxMap from "./vox-map.js";
import sDataRace from "./data-race.js";
import sKineticPromo from "./kinetic-promo.js";
import sDocumentary from "./documentary.js";
import sChatStory from "./chat-story.js";
import sCustomPrompt from "./custom-prompt.js";

export const STYLE_MODULES = {
  "8bit": s8bit,
  "dark-comedy": sDarkComedy,
  "vox-map": sVoxMap,
  "data-race": sDataRace,
  "kinetic-promo": sKineticPromo,
  "documentary": sDocumentary,
  "chat-story": sChatStory,
  "custom-prompt": sCustomPrompt,
  "custom": sCustomPrompt,
  // Map extra UI presets to nearest deterministic template module
  "whiteboard": sDocumentary,
  "apple-launch": sKineticPromo,
  "manim-math": sDataRace,
  "audiogram": sDocumentary,
  "swiss-editorial": sDataRace,
  "stickman": sDarkComedy,
  "shotcraft": sKineticPromo,
};

export function getStyleModule(styleId) {
  return STYLE_MODULES[styleId] || sDarkComedy;
}
