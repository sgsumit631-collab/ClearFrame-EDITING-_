import type {
  AspectRatioMode,
  ComboAnimation,
  EditConfig,
  EffectId,
  FilterId,
  InAnimation,
  LogoWatermarkConfig,
  OutAnimation,
  TargetResolution,
  TextOverlayConfig,
  TextStylePreset,
  WatermarkConfig,
} from "../types";
import { computeOutputDimensions } from "./presets";

export const DEFAULT_EDIT_CONFIG: EditConfig = {
  filterId: "none",
  filterIntensity: 85,
  effectId: "none",
  effectIntensity: 65,
  effectSpeed: 1.0,
  inAnimation: "none",
  outAnimation: "none",
  comboAnimation: "none",
  animationDuration: 1.0,
  speed: 1.0,
  rotation: 0,
  flipX: false,
  flipY: false,
  aspectRatio: "original",
  trimStart: 0,
  trimEnd: 0,
  zebraWarning: false,
  rescueLevel: 1,
  textOverlay: {
    enabled: false,
    content: "ClearFrame Edit",
    style: "clean",
    position: "bottom",
    fontSize: 44,
    color: "#FFFFFF",
    animation: "fade",
  },
  watermark: {
    enabled: false,
    text: "Sumit Kumar",
    corner: "bottom-right",
    opacity: 75,
  },
  logoWatermark: {
    enabled: false,
    dataUrl: null,
    fileName: "",
    corner: "top-right",
    scale: 14,
    opacity: 85,
  },
  audio: {
    videoVolume: 100,
    musicVolume: 65,
    musicName: "",
    musicUrl: null,
    fadeInSec: 0,
    fadeOutSec: 0,
    eqPreset: "flat",
  },
  chromaKey: {
    enabled: false,
    keyColor: "#00b140",
    similarity: 34,
    smoothness: 18,
    background: "dark-studio",
  },
  tiltShift: {
    strength: 0,
    focusRadius: 48,
  },
};

export interface FilterDef {
  id: FilterId;
  index: number;
  name: string;
  nameHi: string;
  swatch: string;
}

export const FILTER_CATALOG: FilterDef[] = [
  { id: "none", index: 0, name: "Original", nameHi: "Normal", swatch: "linear-gradient(135deg,#374151,#1f2937)" },
  { id: "teal-orange", index: 1, name: "Teal & Orange", nameHi: "Teal Orange", swatch: "linear-gradient(135deg,#0f766e,#ea580c)" },
  { id: "warm-sunset", index: 2, name: "Warm Sunset", nameHi: "Warm Sunset", swatch: "linear-gradient(135deg,#f59e0b,#be123c)" },
  { id: "moody-dark", index: 3, name: "Moody Dark", nameHi: "Moody Dark", swatch: "linear-gradient(135deg,#1e293b,#09090b)" },
  { id: "film-35mm", index: 4, name: "Film 35mm", nameHi: "Film 35mm", swatch: "linear-gradient(135deg,#a16207,#292524)" },
  { id: "vivid-pop", index: 5, name: "Vivid Pop", nameHi: "Vivid Pop", swatch: "linear-gradient(135deg,#ec4899,#2563eb)" },
  { id: "cyber-night", index: 6, name: "Neon Night", nameHi: "Neon Night", swatch: "linear-gradient(135deg,#7c3aed,#06b6d4)" },
  { id: "bw-noir", index: 7, name: "B&W Noir", nameHi: "Black & White", swatch: "linear-gradient(135deg,#e5e7eb,#111827)" },
  { id: "vintage-fade", index: 8, name: "Vintage Fade", nameHi: "Vintage Fade", swatch: "linear-gradient(135deg,#d6d3d1,#78716c)" },
  { id: "golden-hour", index: 9, name: "Golden Hour", nameHi: "Golden Hour", swatch: "linear-gradient(135deg,#fcd34d,#b45309)" },
  { id: "cool-arctic", index: 10, name: "Cool Arctic", nameHi: "Cool Arctic", swatch: "linear-gradient(135deg,#7dd3fc,#1e3a8a)" },
  { id: "matte-cinema", index: 11, name: "Matte Cinema", nameHi: "Matte Cinema", swatch: "linear-gradient(135deg,#475569,#18181b)" },
];

export interface EffectDef {
  id: EffectId;
  index: number;
  name: string;
  nameHi: string;
  desc: string;
  descHi: string;
}

export const EFFECT_CATALOG: EffectDef[] = [
  { id: "none", index: 0, name: "None", nameHi: "Koi Nahi", desc: "Clean frame", descHi: "Saaf video" },
  { id: "rgb-glitch", index: 1, name: "RGB Glitch", nameHi: "RGB Glitch", desc: "Split shift", descHi: "Color glitch" },
  { id: "vhs-retro", index: 2, name: "VHS Retro", nameHi: "VHS Retro", desc: "Scanlines", descHi: "Purana TV look" },
  { id: "dream-glow", index: 3, name: "Dream Glow", nameHi: "Soft Glow", desc: "Soft bloom", descHi: "Soft chamak" },
  { id: "chromatic-lens", index: 4, name: "Lens Split", nameHi: "Lens Split", desc: "Prism edges", descHi: "Kinare color split" },
  { id: "pulse-beat", index: 5, name: "Beat Pulse", nameHi: "Beat Pulse", desc: "Rhythm glow", descHi: "Beat zoom & light" },
  { id: "light-leak", index: 6, name: "Light Leak", nameHi: "Light Leak", desc: "Warm flare", descHi: "Warm roshni streak" },
  { id: "edge-neon", index: 7, name: "Outline Glow", nameHi: "Edge Glow", desc: "Lit contours", descHi: "Edges highlight" },
  { id: "retro-sepia", index: 8, name: "Old Sepia", nameHi: "Purana Sepia", desc: "Archive tone", descHi: "Classic archive" },
  { id: "flash-strobe", index: 9, name: "Flash Cut", nameHi: "Flash Effect", desc: "Soft flash", descHi: "Halka flash beat" },
  { id: "cinema-bars", index: 10, name: "Cinema Bars", nameHi: "Cinema Frame", desc: "2.35:1 matte", descHi: "Movie black bars" },
  { id: "lightning-bolt", index: 11, name: "Thunder Strike", nameHi: "Bijli Flash", desc: "Electric arc", descHi: "Tez bijli chamak" },
  { id: "diamond-sparkle", index: 12, name: "Star Sparkle", nameHi: "Diamond Spark", desc: "Highlight stars", descHi: "Chamakte sitare" },
  { id: "rain-glass", index: 13, name: "Rain Lens", nameHi: "Baarish Drops", desc: "Moving streaks", descHi: "Lens par baarish" },
  { id: "kaleido-mirror", index: 14, name: "Mirror Twin", nameHi: "Mirror Twin", desc: "Prism symmetry", descHi: "Double mirror look" },
  { id: "thermal-cam", index: 15, name: "Thermal Vision", nameHi: "Thermal Heat", desc: "Infrared glow", descHi: "Heat camera look" },
  { id: "halation-35", index: 16, name: "35mm Halation", nameHi: "Film Halation", desc: "Red glow rim", descHi: "Cinema red bloom" },
  { id: "ripple-wave", index: 17, name: "Liquid Ripple", nameHi: "Water Wave", desc: "Smooth ripple", descHi: "Paani jaisi lehar" },
  { id: "speed-lines", index: 18, name: "Speed Lines", nameHi: "Anime Speed", desc: "Radial motion", descHi: "Fast action lines" },
];

export const IN_ANIMATIONS: { id: InAnimation; name: string; nameHi: string }[] = [
  { id: "none", name: "None", nameHi: "None" },
  { id: "fade-in", name: "Fade In", nameHi: "Fade In" },
  { id: "zoom-in", name: "Zoom In", nameHi: "Zoom In" },
  { id: "slide-left", name: "Slide Left", nameHi: "Left Slide" },
  { id: "slide-right", name: "Slide Right", nameHi: "Right Slide" },
  { id: "slide-up", name: "Slide Up", nameHi: "Up Slide" },
  { id: "pop-bounce", name: "Pop Bounce", nameHi: "Pop Bounce" },
  { id: "spin-in", name: "Spin Zoom", nameHi: "Spin Zoom" },
  { id: "blur-in", name: "Focus Pull", nameHi: "Blur se Clear" },
  { id: "swing-in", name: "Swing Tilt", nameHi: "Swing Entry" },
  { id: "flash-in", name: "Impact Punch", nameHi: "Punch Zoom" },
];

export const OUT_ANIMATIONS: { id: OutAnimation; name: string; nameHi: string }[] = [
  { id: "none", name: "None", nameHi: "None" },
  { id: "fade-out", name: "Fade Out", nameHi: "Fade Out" },
  { id: "zoom-out", name: "Zoom Out", nameHi: "Zoom Out" },
  { id: "slide-down", name: "Slide Down", nameHi: "Down Slide" },
  { id: "blur-fade", name: "Soft Dissolve", nameHi: "Blur Fade" },
  { id: "spin-out", name: "Spin Out", nameHi: "Spin Exit" },
  { id: "whip-left", name: "Whip Left", nameHi: "Fast Left Cut" },
  { id: "whip-right", name: "Whip Right", nameHi: "Fast Right Cut" },
  { id: "shutter-out", name: "Shutter Close", nameHi: "Zoom Close" },
];

export const COMBO_ANIMATIONS: { id: ComboAnimation; name: string; nameHi: string }[] = [
  { id: "none", name: "None", nameHi: "None" },
  { id: "ken-burns", name: "Ken Burns", nameHi: "Slow Zoom" },
  { id: "slow-shake", name: "Handheld", nameHi: "Camera Shake" },
  { id: "heartbeat", name: "Heartbeat", nameHi: "Beat Zoom" },
  { id: "drift-pan", name: "Drift Pan", nameHi: "Smooth Pan" },
  { id: "float", name: "Float", nameHi: "Soft Float" },
  { id: "pendulum", name: "Pendulum", nameHi: "Sway Tilt" },
  { id: "zoom-pulse", name: "Bounce Zoom", nameHi: "Wave Zoom" },
  { id: "spin-drift", name: "Orbit Spin", nameHi: "Slow Spin" },
  { id: "earthquake", name: "Bass Shake", nameHi: "Heavy Shake" },
  { id: "glitch-hop", name: "Step Cut", nameHi: "Snap Zoom" },
];

export const ASPECT_RATIOS: { id: AspectRatioMode; label: string; ratio: number | null; note: string }[] = [
  { id: "original", label: "Original", ratio: null, note: "Source" },
  { id: "9:16", label: "9:16", ratio: 9 / 16, note: "Reels / Shorts" },
  { id: "1:1", label: "1:1", ratio: 1, note: "Square" },
  { id: "4:5", label: "4:5", ratio: 4 / 5, note: "Feed Post" },
  { id: "16:9", label: "16:9", ratio: 16 / 9, note: "YouTube" },
];

export const TEXT_STYLES: { id: TextStylePreset; name: string; nameHi: string }[] = [
  { id: "clean", name: "Clean White", nameHi: "Clean White" },
  { id: "bold-yellow", name: "Bold Caption", nameHi: "Reel Caption" },
  { id: "subtitle", name: "Subtitle Bar", nameHi: "Subtitle Box" },
  { id: "accent-box", name: "Amber Badge", nameHi: "Highlight Box" },
  { id: "minimal", name: "Minimal", nameHi: "Simple" },
];

export function getFilterIndex(id: FilterId): number {
  return FILTER_CATALOG.find((f) => f.id === id)?.index ?? 0;
}

export function getEffectIndex(id: EffectId): number {
  return EFFECT_CATALOG.find((e) => e.id === id)?.index ?? 0;
}

export function computeAspectOutputDimensions(
  srcWidth: number,
  srcHeight: number,
  rotation: 0 | 90 | 180 | 270,
  aspectRatio: AspectRatioMode,
  target: TargetResolution
): { width: number; height: number } {
  const rotW = rotation === 90 || rotation === 270 ? srcHeight : srcWidth;
  const rotH = rotation === 90 || rotation === 270 ? srcWidth : srcHeight;
  const ratioDef = ASPECT_RATIOS.find((a) => a.id === aspectRatio);

  if (!ratioDef || ratioDef.ratio === null) {
    return computeOutputDimensions(rotW, rotH, target);
  }

  // Derive aspect-cropped dimensions keeping roughly original resolution area
  const r = ratioDef.ratio;
  const baseH = rotH;
  const cropW = Math.round(baseH * r);
  return computeOutputDimensions(cropW, baseH, target);
}

export interface ComputedAnimationState {
  scale: number;
  offsetX: number; // UV units
  offsetY: number; // UV units
  opacity: number;
  blur: number; // 0..1
  rotate: number; // radians
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function computeAnimationState(
  config: EditConfig,
  clipTime: number,
  clipDuration: number
): ComputedAnimationState {
  const dur = Math.max(0.2, Math.min(config.animationDuration, clipDuration * 0.48 || 1));
  const total = Math.max(0.5, clipDuration || 12);
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let opacity = 1;
  let blur = 0;
  let rotate = 0;

  // IN animation
  if (config.inAnimation !== "none" && clipTime < dur) {
    const p = Math.max(0, Math.min(1, clipTime / dur));
    const e = easeOutCubic(p);
    switch (config.inAnimation) {
      case "fade-in":
        opacity *= e;
        break;
      case "zoom-in":
        scale *= 0.65 + 0.35 * e;
        opacity *= Math.min(1, p * 2.2);
        break;
      case "slide-left":
        offsetX += (1 - e) * 0.35;
        opacity *= Math.min(1, p * 2);
        break;
      case "slide-right":
        offsetX -= (1 - e) * 0.35;
        opacity *= Math.min(1, p * 2);
        break;
      case "slide-up":
        offsetY -= (1 - e) * 0.35;
        opacity *= Math.min(1, p * 2);
        break;
      case "pop-bounce":
        scale *= Math.max(0.1, easeOutBack(p));
        opacity *= Math.min(1, p * 3);
        break;
      case "spin-in":
        scale *= 0.35 + 0.65 * e;
        rotate += (1 - e) * 1.15;
        opacity *= Math.min(1, p * 2.4);
        break;
      case "blur-in":
        scale *= 1.14 - 0.14 * e;
        blur = Math.max(blur, 1 - e);
        opacity *= Math.min(1, p * 2.0);
        break;
      case "swing-in":
        rotate += Math.sin((1 - e) * Math.PI * 1.5) * (1 - e) * 0.28;
        scale *= 0.92 + 0.08 * e;
        opacity *= Math.min(1, p * 2.5);
        break;
      case "flash-in":
        scale *= 1.48 - 0.48 * easeOutBack(p);
        blur = Math.max(blur, (1 - p) * 0.45);
        opacity *= Math.min(1, p * 4.0);
        break;
    }
  }

  // OUT animation
  const rem = total - clipTime;
  if (config.outAnimation !== "none" && rem < dur) {
    const p = Math.max(0, Math.min(1, rem / dur));
    const e = easeOutCubic(p);
    switch (config.outAnimation) {
      case "fade-out":
        opacity *= e;
        break;
      case "zoom-out":
        scale *= 0.72 + 0.28 * e;
        opacity *= e;
        break;
      case "slide-down":
        offsetY += (1 - e) * 0.35;
        opacity *= e;
        break;
      case "blur-fade":
        blur = Math.max(blur, 1 - e);
        opacity *= Math.max(0.15, e);
        break;
      case "spin-out":
        scale *= Math.max(0.25, e);
        rotate -= (1 - e) * 1.25;
        opacity *= e;
        break;
      case "whip-left":
        offsetX -= (1 - e) * 0.55;
        blur = Math.max(blur, (1 - e) * 0.7);
        opacity *= Math.max(0.2, e);
        break;
      case "whip-right":
        offsetX += (1 - e) * 0.55;
        blur = Math.max(blur, (1 - e) * 0.7);
        opacity *= Math.max(0.2, e);
        break;
      case "shutter-out":
        scale *= Math.max(0.22, e * e);
        rotate += (1 - e) * 0.35;
        opacity *= Math.min(1, e * 1.3);
        break;
    }
  }

  // COMBO continuous animation
  switch (config.comboAnimation) {
    case "ken-burns":
      scale *= 1.0 + (clipTime / total) * 0.14;
      break;
    case "slow-shake":
      offsetX += Math.sin(clipTime * 7.5) * 0.008 + Math.cos(clipTime * 13.0) * 0.004;
      offsetY += Math.cos(clipTime * 6.3) * 0.007;
      scale *= 1.05;
      break;
    case "heartbeat": {
      const beat = Math.pow(Math.abs(Math.sin(clipTime * Math.PI * 1.6)), 8);
      scale *= 1.0 + beat * 0.07;
      break;
    }
    case "drift-pan":
      offsetX += Math.sin(clipTime * 0.65) * 0.04;
      scale *= 1.1;
      break;
    case "float":
      offsetY += Math.sin(clipTime * 1.9) * 0.018;
      scale *= 1.05;
      break;
    case "pendulum":
      rotate += Math.sin(clipTime * 1.8) * 0.055;
      scale *= 1.12;
      break;
    case "zoom-pulse":
      scale *= 1.06 + Math.sin(clipTime * 3.1) * 0.065;
      break;
    case "spin-drift":
      rotate += Math.sin(clipTime * 0.9) * 0.12;
      scale *= 1.18 + Math.cos(clipTime * 1.2) * 0.05;
      break;
    case "earthquake":
      offsetX += Math.sin(clipTime * 29.0) * 0.014 * (0.4 + 0.6 * Math.abs(Math.sin(clipTime * 3.2)));
      offsetY += Math.cos(clipTime * 34.0) * 0.012 * (0.4 + 0.6 * Math.abs(Math.sin(clipTime * 3.2)));
      rotate += Math.sin(clipTime * 21.0) * 0.018;
      scale *= 1.08;
      break;
    case "glitch-hop": {
      const step = Math.floor(clipTime * 2.2) % 3;
      scale *= step === 0 ? 1.0 : step === 1 ? 1.14 : 1.07;
      offsetX += step === 2 ? 0.018 : step === 1 ? -0.014 : 0;
      break;
    }
  }

  return { scale, offsetX, offsetY, opacity, blur, rotate };
}

export function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  textConfig: TextOverlayConfig,
  clipTime: number,
  clipDuration: number
): void {
  if (!textConfig.enabled || !textConfig.content.trim()) return;

  const scaleFactor = Math.min(width, height) / 720;
  const fontPx = Math.max(14, Math.round(textConfig.fontSize * scaleFactor));

  let alpha = 1;
  let yShift = 0;
  let fontScale = 1;
  let displayText = textConfig.content;

  if (textConfig.animation === "fade") {
    const enter = Math.min(1, clipTime / 0.6);
    const exit = Math.min(1, Math.max(0, (clipDuration - clipTime) / 0.5));
    alpha = Math.min(enter, exit);
  } else if (textConfig.animation === "slide-up") {
    const enter = easeOutCubic(Math.min(1, clipTime / 0.65));
    alpha = enter;
    yShift = (1 - enter) * fontPx * 0.9;
  } else if (textConfig.animation === "pulse") {
    fontScale = 1 + Math.sin(clipTime * 4.5) * 0.045;
  } else if (textConfig.animation === "typewriter") {
    const chars = Math.max(1, Math.floor((clipTime / 1.8) * textConfig.content.length));
    displayText = clipTime >= 1.8 ? textConfig.content : textConfig.content.slice(0, chars);
  }

  const baseY =
    textConfig.position === "top"
      ? height * 0.14
      : textConfig.position === "center"
        ? height * 0.5
        : height * 0.85;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(width / 2, baseY + yShift);
  ctx.scale(fontScale, fontScale);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const fontWeight = textConfig.style === "minimal" ? "500" : "700";
  const family = '"Outfit", "DM Sans", system-ui, sans-serif';
  ctx.font = `${fontWeight} ${fontPx}px ${family}`;

  const metrics = ctx.measureText(displayText);
  const padX = fontPx * 0.52;
  const padY = fontPx * 0.28;
  const boxW = Math.min(width * 0.9, metrics.width + padX * 2);
  const boxH = fontPx + padY * 2;

  if (textConfig.style === "subtitle") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, Math.max(4, fontPx * 0.18));
    ctx.fill();
    ctx.fillStyle = textConfig.color || "#FFFFFF";
    ctx.fillText(displayText, 0, 1, width * 0.86);
  } else if (textConfig.style === "accent-box") {
    ctx.fillStyle = "#F5A623";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, Math.max(4, fontPx * 0.2));
    ctx.fill();
    ctx.fillStyle = "#0B0C0E";
    ctx.fillText(displayText, 0, 1, width * 0.86);
  } else if (textConfig.style === "bold-yellow") {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, fontPx * 0.16);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
    ctx.strokeText(displayText, 0, 0, width * 0.88);
    ctx.fillStyle = textConfig.color === "#FFFFFF" ? "#FDE047" : textConfig.color;
    ctx.fillText(displayText, 0, 0, width * 0.88);
  } else if (textConfig.style === "clean") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
    ctx.shadowBlur = Math.max(6, fontPx * 0.26);
    ctx.shadowOffsetY = Math.max(1, fontPx * 0.06);
    ctx.fillStyle = textConfig.color || "#FFFFFF";
    ctx.fillText(displayText, 0, 0, width * 0.88);
  } else {
    ctx.fillStyle = textConfig.color || "#FFFFFF";
    ctx.fillText(displayText, 0, 0, width * 0.88);
  }

  ctx.restore();
}

export function drawWatermarkOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  wm: WatermarkConfig
): void {
  if (!wm.enabled || !wm.text.trim()) return;
  const scaleFactor = Math.min(width, height) / 720;
  const fontPx = Math.max(11, Math.round(18 * scaleFactor));
  const pad = Math.max(12, Math.round(24 * scaleFactor));

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(1, wm.opacity / 100));
  ctx.font = `600 ${fontPx}px "Outfit", "DM Sans", system-ui, sans-serif`;
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = Math.max(3, fontPx * 0.25);
  ctx.fillStyle = "#FFFFFF";

  const isRight = wm.corner === "top-right" || wm.corner === "bottom-right";
  const isBottom = wm.corner === "bottom-left" || wm.corner === "bottom-right";
  ctx.textAlign = isRight ? "right" : "left";
  ctx.textBaseline = isBottom ? "bottom" : "top";
  ctx.fillText(wm.text.trim(), isRight ? width - pad : pad, isBottom ? height - pad : pad);
  ctx.restore();
}

export function drawLogoWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: LogoWatermarkConfig,
  imgEl: HTMLImageElement | null
): void {
  if (!logo.enabled || !imgEl || !imgEl.complete || imgEl.naturalWidth <= 0) return;

  const shortSide = Math.min(width, height);
  const drawW = Math.max(24, Math.round(shortSide * (logo.scale / 100)));
  const aspect = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight);
  const drawH = Math.max(16, Math.round(drawW / aspect));
  const pad = Math.max(12, Math.round(shortSide * 0.035));

  const isRight = logo.corner === "top-right" || logo.corner === "bottom-right";
  const isBottom = logo.corner === "bottom-left" || logo.corner === "bottom-right";
  const x = isRight ? width - pad - drawW : pad;
  const y = isBottom ? height - pad - drawH : pad;

  ctx.save();
  ctx.globalAlpha = Math.max(0.15, Math.min(1, logo.opacity / 100));
  ctx.drawImage(imgEl, x, y, drawW, drawH);
  ctx.restore();
}
