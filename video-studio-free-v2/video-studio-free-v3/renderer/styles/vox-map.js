/**
 * Style module: vox-map — Torn paper halftone texture with route/pin progression
 */
export default {
  id: "vox-map",
  description: "Torn paper halftone texture with route/pin progression",
  palette: { bg: "#141414", surface: "#2B2620", accent: "#E63946" },
  motion: "halftone_map",
  buildFilter(width, height, fps, durationSec) {
    const bgHex = "#141414".replace("#", "0x");
    const accHex = "#E63946".replace("#", "0x");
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
