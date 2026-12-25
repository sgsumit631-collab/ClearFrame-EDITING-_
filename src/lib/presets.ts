import type { EnhanceSettings, Preset, TargetResolution, ExportQuality } from "../types";

export const DEFAULT_SETTINGS: EnhanceSettings = {
  sharpness: 0,
  denoise: 0,
  deblock: 0,
  clarity: 0,
  exposure: 0,
  contrast: 0,
  shadows: 0,
  highlights: 0,
  saturation: 0,
  vibrance: 0,
  temperature: 0,
  tint: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
  lift: { x: 0, y: 0 },
  gamma: { x: 0, y: 0 },
  gain: { x: 0, y: 0 },
};

export const INITIAL_BALANCED_SETTINGS: EnhanceSettings = {
  sharpness: 52,
  denoise: 28,
  deblock: 22,
  clarity: 38,
  exposure: 8,
  contrast: 18,
  shadows: 34,
  highlights: -14,
  saturation: 12,
  vibrance: 24,
  temperature: 4,
  tint: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
  lift: { x: -0.04, y: -0.02 },
  gamma: { x: 0, y: 0 },
  gain: { x: 0.05, y: 0.02 },
};

export const ULTRA_RESCUE_SETTINGS: EnhanceSettings = {
  sharpness: 84,
  denoise: 64,
  deblock: 80,
  clarity: 66,
  exposure: 10,
  contrast: 24,
  shadows: 46,
  highlights: -18,
  saturation: 12,
  vibrance: 28,
  temperature: 3,
  tint: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
  lift: { x: -0.04, y: -0.02 },
  gamma: { x: 0.01, y: 0.01 },
  gain: { x: 0.04, y: 0.02 },
};

export const BUILTIN_PRESETS: Preset[] = [
  {
    id: "ultra-rescue",
    name: "Ultra HD Rescue",
    nameHi: "Ultra HD Rescue",
    description: "Heavy deblocking, chroma denoise, and crisp bicubic recovery for 144p–360p clips.",
    descriptionHi: "144p, 240p, 360p aur WhatsApp ke dhundhle video ko maximum clear & crisp HD banata hai.",
    settings: ULTRA_RESCUE_SETTINGS,
  },
  {
    id: "balanced-hd",
    name: "Balanced HD",
    nameHi: "Balanced HD",
    description: "Everyday crisp sharpening, subtle denoise, and natural contrast.",
    descriptionHi: "Har roz ke video ke liye crisp detail, halka noise removal aur natural color.",
    settings: INITIAL_BALANCED_SETTINGS,
  },
  {
    id: "portrait-face",
    name: "Portrait & Face",
    nameHi: "Portrait aur Chehra",
    description: "Gentle noise smoothing with skin-safe vibrance and clear eyes.",
    descriptionHi: "Soft skin tone bachate hue chehre aur aankhon ko clear aur sharp banata hai.",
    settings: {
      sharpness: 42,
      denoise: 36,
      deblock: 18,
      clarity: 24,
      exposure: 10,
      contrast: 14,
      shadows: 28,
      highlights: -12,
      saturation: 6,
      vibrance: 22,
      temperature: 6,
      tint: 2,
      fade: 0,
      grain: 0,
      vignette: 8,
      lift: { x: 0, y: 0 },
      gamma: { x: 0.03, y: 0.02 },
      gain: { x: 0.04, y: 0.01 },
    },
  },
  {
    id: "night-low-light",
    name: "Night & Low Light",
    nameHi: "Raat / Low Light",
    description: "Strong bilateral denoise with deep shadow recovery for dark clips.",
    descriptionHi: "Andhere video ka grain hatata hai aur shadows se detail wapas lata hai.",
    settings: {
      sharpness: 38,
      denoise: 68,
      deblock: 44,
      clarity: 30,
      exposure: 22,
      contrast: 16,
      shadows: 64,
      highlights: -20,
      saturation: 14,
      vibrance: 26,
      temperature: 8,
      tint: 0,
      fade: 0,
      grain: 0,
      vignette: 12,
      lift: { x: -0.06, y: -0.03 },
      gamma: { x: 0, y: 0 },
      gain: { x: 0.08, y: 0.03 },
    },
  },
  {
    id: "old-archive",
    name: "Old 480p Archive",
    nameHi: "Purana 480p Video",
    description: "Aggressive deblocking, midtone clarity, and vintage color revival.",
    descriptionHi: "Purani dhundhli videos ki blur aur pixel blocks saaf karke nayi jaan dalta hai.",
    settings: {
      sharpness: 64,
      denoise: 42,
      deblock: 62,
      clarity: 54,
      exposure: 12,
      contrast: 24,
      shadows: 40,
      highlights: -16,
      saturation: 18,
      vibrance: 30,
      temperature: 6,
      tint: 0,
      fade: 6,
      grain: 12,
      vignette: 16,
      lift: { x: -0.02, y: 0.02 },
      gamma: { x: 0.04, y: 0.02 },
      gain: { x: 0.05, y: 0.03 },
    },
  },
  {
    id: "action-crisp",
    name: "Action & Crisp",
    nameHi: "Action aur Tez Detail",
    description: "High edge-aware sharpening and punchy HDR contrast for motion.",
    descriptionHi: "Travel, sports aur outdoor video ke liye maximum sharpness aur vibrant look.",
    settings: {
      sharpness: 76,
      denoise: 20,
      deblock: 18,
      clarity: 52,
      exposure: 6,
      contrast: 28,
      shadows: 26,
      highlights: -24,
      saturation: 16,
      vibrance: 28,
      temperature: 2,
      tint: 0,
      fade: 0,
      grain: 0,
      vignette: 10,
      lift: { x: -0.03, y: -0.02 },
      gamma: { x: 0, y: 0 },
      gain: { x: 0.03, y: 0.02 },
    },
  },
  {
    id: "social-4k",
    name: "Social Reel 4K",
    nameHi: "Reel / Shorts 4K",
    description: "Vivid, clean highlights tuned for mobile screens and 4K uploads.",
    descriptionHi: "Instagram Reels aur YouTube Shorts ke liye bright, vivid aur clean 4K finish.",
    settings: {
      sharpness: 62,
      denoise: 30,
      deblock: 26,
      clarity: 44,
      exposure: 10,
      contrast: 22,
      shadows: 32,
      highlights: -18,
      saturation: 20,
      vibrance: 36,
      temperature: 5,
      tint: 0,
      fade: 0,
      grain: 0,
      vignette: 8,
      lift: { x: -0.05, y: -0.02 },
      gamma: { x: 0.02, y: 0.01 },
      gain: { x: 0.06, y: 0.03 },
    },
  },
];

export const TARGET_RESOLUTIONS: {
  id: TargetResolution;
  label: string;
  shortSide: number;
  maxLongSide: number;
}[] = [
  { id: "original", label: "Original", shortSide: 0, maxLongSide: 0 },
  { id: "720p", label: "720p HD", shortSide: 720, maxLongSide: 1280 },
  { id: "1080p", label: "1080p Full HD", shortSide: 1080, maxLongSide: 1920 },
  { id: "1440p", label: "1440p 2K", shortSide: 1440, maxLongSide: 2560 },
  { id: "2160p", label: "2160p 4K", shortSide: 2160, maxLongSide: 3840 },
];

export const QUALITY_BITRATE_MULTIPLIER: Record<ExportQuality, number> = {
  standard: 1.0,
  high: 1.8,
  ultra: 3.0,
};

export function computeOutputDimensions(
  srcWidth: number,
  srcHeight: number,
  target: TargetResolution
): { width: number; height: number } {
  const safeW = Math.max(2, Math.round(srcWidth / 2) * 2);
  const safeH = Math.max(2, Math.round(srcHeight / 2) * 2);

  if (target === "original") {
    return { width: safeW, height: safeH };
  }

  const spec = TARGET_RESOLUTIONS.find((r) => r.id === target);
  if (!spec || spec.shortSide === 0) {
    return { width: safeW, height: safeH };
  }

  const isLandscape = safeW >= safeH;
  const aspect = safeW / safeH;

  let outW: number;
  let outH: number;
  if (isLandscape) {
    outH = spec.shortSide;
    outW = Math.round(outH * aspect);
    if (outW > spec.maxLongSide) {
      outW = spec.maxLongSide;
      outH = Math.round(outW / aspect);
    }
  } else {
    outW = spec.shortSide;
    outH = Math.round(outW / aspect);
    if (outH > spec.maxLongSide) {
      outH = spec.maxLongSide;
      outW = Math.round(outH * aspect);
    }
  }

  // Ensure even dimensions for video encoders
  return {
    width: Math.max(2, Math.round(outW / 2) * 2),
    height: Math.max(2, Math.round(outH / 2) * 2),
  };
}

export function estimateBitrateBps(
  width: number,
  height: number,
  fps: number,
  quality: ExportQuality
): number {
  const pixelsPerSec = width * height * fps;
  // Base ~0.12 bits per pixel (1080p30 ≈ 7.5 Mbps, 4K30 ≈ 30 Mbps)
  const baseBps = Math.max(3_000_000, Math.min(45_000_000, pixelsPerSec * 0.12));
  return Math.round(baseBps * QUALITY_BITRATE_MULTIPLIER[quality]);
}

export interface SampleScene {
  id: string;
  name: string;
  nameHi: string;
  caption: string;
  captionHi: string;
  src: string;
  width: number;
  height: number;
  duration: number;
  recommendedPreset: string;
}

export const SAMPLE_SCENES: SampleScene[] = [
  {
    id: "udaipur-twilight",
    name: "Twilight Riverside",
    nameHi: "Shaam ka Riverside",
    caption: "Low-light noise, deep shadows & lantern detail",
    captionHi: "Kam roshni wala noise, dark shadows aur sharp detail test",
    src: "/src/assets/images/sample_twilight_market_1798205583884.jpg",
    width: 1280,
    height: 720,
    duration: 12,
    recommendedPreset: "balanced-hd",
  },
  {
    id: "filmmaker-portrait",
    name: "Window Portrait",
    nameHi: "Studio Portrait",
    caption: "Natural skin texture, eye focus & dynamic range",
    captionHi: "Skin tone, aankhon ki sharpness aur roshni balance test",
    src: "/src/assets/images/sample_portrait_light_1798205583631.jpg",
    width: 1280,
    height: 720,
    duration: 12,
    recommendedPreset: "portrait-face",
  },
];

const CUSTOM_PRESETS_KEY = "clearframe_custom_presets_v1";

export function loadCustomPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === "string" && typeof p.name === "string" && p.settings);
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: Preset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota issues
  }
}
