/**
 * Style module: dark-comedy — Vibrant dark-comic Egyptian canvas with lip bounce & shakes
 */
export default {
  id: "dark-comedy",
  description: "Vibrant dark-comic Egyptian canvas with lip bounce & shakes",
  palette: { bg: "#0B0F14", surface: "#1C1427", accent: "#FFD166" },
  motion: "reactive_avatar",
  buildFilter(width, height, fps, durationSec) {
    const bgHex = "#0B0F14".replace("#", "0x");
    const accHex = "#FFD166".replace("#", "0x");
    // Animated accent progress bar + subtle reactive pulse box (deterministic FFmpeg filter)
    return [
      `color=c=${bgHex}:s=${width}x${height}:r=${fps}:d=${durationSec}`,
      `drawbox=x=0:y=${height - 28}:w='max(1,${width}*t/${durationSec})':h=18:color=${accHex}@0.92:t=fill`,
      `drawbox=x=64:y=140:w=${width - 128}:h=6:color=${accHex}@0.35:t=fill`,
      `drawbox=x='(w-260)/2':y='(h-260)/2+sin(t*6)*24':w=260:h=260:color=${accHex}@0.18:t=fill`,
      `drawbox=x='(w-180)/2':y='(h-180)/2+sin(t*6)*24':w=180:h=180:color=${accHex}@0.55:t=6`,
    ].join(",");
  },
};
