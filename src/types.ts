export type Language = "en" | "hi";

export type TargetResolution = "original" | "720p" | "1080p" | "1440p" | "2160p";

export type ViewMode = "split" | "side-by-side" | "enhanced" | "original";

export type ExportQuality = "standard" | "high" | "ultra";

export type ExportFps = 24 | 30 | 60;

export type FilterId =
  | "none"
  | "teal-orange"
  | "warm-sunset"
  | "moody-dark"
  | "film-35mm"
  | "vivid-pop"
  | "cyber-night"
  | "bw-noir"
  | "vintage-fade"
  | "golden-hour"
  | "cool-arctic"
  | "matte-cinema";

export type EffectId =
  | "none"
  | "rgb-glitch"
  | "vhs-retro"
  | "dream-glow"
  | "chromatic-lens"
  | "pulse-beat"
  | "light-leak"
  | "edge-neon"
  | "retro-sepia"
  | "flash-strobe"
  | "cinema-bars"
  | "lightning-bolt"
  | "diamond-sparkle"
  | "rain-glass"
  | "kaleido-mirror"
  | "thermal-cam"
  | "halation-35"
  | "ripple-wave"
  | "speed-lines";

export type InAnimation =
  | "none"
  | "fade-in"
  | "zoom-in"
  | "slide-left"
  | "slide-right"
  | "slide-up"
  | "pop-bounce"
  | "spin-in"
  | "blur-in"
  | "swing-in"
  | "flash-in";

export type OutAnimation =
  | "none"
  | "fade-out"
  | "zoom-out"
  | "slide-down"
  | "blur-fade"
  | "spin-out"
  | "whip-left"
  | "whip-right"
  | "shutter-out";

export type ComboAnimation =
  | "none"
  | "ken-burns"
  | "slow-shake"
  | "heartbeat"
  | "drift-pan"
  | "float"
  | "pendulum"
  | "zoom-pulse"
  | "spin-drift"
  | "earthquake"
  | "glitch-hop";

export type AspectRatioMode = "original" | "9:16" | "1:1" | "4:5" | "16:9";

export type TextStylePreset = "clean" | "bold-yellow" | "subtitle" | "accent-box" | "minimal";

export type TextPosition = "top" | "center" | "bottom";

export type TextAnimation = "none" | "fade" | "slide-up" | "pulse" | "typewriter";

export interface ColorWheelVector {
  x: number; // -1 to 1 (cool -> warm)
  y: number; // -1 to 1 (green/teal -> magenta/gold)
}

export interface EnhanceSettings {
  sharpness: number; // 0 to 100
  denoise: number; // 0 to 100
  deblock: number; // 0 to 100
  clarity: number; // 0 to 100
  exposure: number; // -50 to 50
  contrast: number; // -30 to 60
  shadows: number; // 0 to 100
  highlights: number; // -50 to 50
  saturation: number; // -40 to 60
  vibrance: number; // -20 to 60
  temperature: number; // -40 to 40
  tint: number; // -40 to 40 (green to magenta)
  fade: number; // 0 to 100
  grain: number; // 0 to 100
  vignette: number; // 0 to 100
  lift: ColorWheelVector; // Shadows color wheel
  gamma: ColorWheelVector; // Midtones color wheel
  gain: ColorWheelVector; // Highlights color wheel
}

export interface TextOverlayConfig {
  enabled: boolean;
  content: string;
  style: TextStylePreset;
  position: TextPosition;
  fontSize: number; // 18 to 96 (relative to 720p base)
  color: string;
  animation: TextAnimation;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  corner: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  opacity: number; // 10 to 100
}

export interface LogoWatermarkConfig {
  enabled: boolean;
  dataUrl: string | null;
  fileName: string;
  corner: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  scale: number; // 6 to 30 (% of shorter side)
  opacity: number; // 15 to 100
}

export type AudioEqPreset = "flat" | "voice" | "bass" | "crisp";

export interface AudioConfig {
  videoVolume: number; // 0 to 200 (%)
  musicVolume: number; // 0 to 150 (%)
  musicName: string;
  musicUrl: string | null;
  fadeInSec: number; // 0 to 3
  fadeOutSec: number; // 0 to 3
  eqPreset: AudioEqPreset;
}

export type ChromaBgMode = "dark-studio" | "sunset" | "clean-white" | "neon-blue";

export interface ChromaKeyConfig {
  enabled: boolean;
  keyColor: string; // hex
  similarity: number; // 10 to 80
  smoothness: number; // 5 to 60
  background: ChromaBgMode;
}

export interface TiltShiftConfig {
  strength: number; // 0 to 100
  focusRadius: number; // 20 to 85
}

export interface EditConfig {
  filterId: FilterId;
  filterIntensity: number; // 0 to 100
  effectId: EffectId;
  effectIntensity: number; // 0 to 100
  effectSpeed: number; // 0.5 to 2.5
  inAnimation: InAnimation;
  outAnimation: OutAnimation;
  comboAnimation: ComboAnimation;
  animationDuration: number; // 0.3 to 3.0 seconds
  speed: number; // 0.25 to 2.5
  rotation: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
  aspectRatio: AspectRatioMode;
  trimStart: number; // seconds
  trimEnd: number; // seconds (0 means full duration)
  zebraWarning: boolean;
  rescueLevel: 0 | 1 | 2;
  textOverlay: TextOverlayConfig;
  watermark: WatermarkConfig;
  logoWatermark: LogoWatermarkConfig;
  audio: AudioConfig;
  chromaKey: ChromaKeyConfig;
  tiltShift: TiltShiftConfig;
}

export interface DirectorResult {
  title: string;
  explanation: string;
  hookCaption: string;
  hashtags: string[];
  textStyle: TextStylePreset;
  aspectRatio: AspectRatioMode;
  filterId: FilterId;
  filterIntensity: number;
  effectId: EffectId;
  effectIntensity: number;
  settings: EnhanceSettings;
}

export interface GradeSnapshot {
  label: "A" | "B";
  settings: EnhanceSettings;
  editConfig: Pick<EditConfig, "filterId" | "filterIntensity" | "effectId" | "effectIntensity">;
  savedAt: number;
}

export interface Preset {
  id: string;
  name: string;
  nameHi: string;
  description: string;
  descriptionHi: string;
  settings: EnhanceSettings;
  isCustom?: boolean;
}

export interface AnalysisResult {
  sceneType: string;
  summary: string;
  issues: string[];
  tips: string[];
  recommendedTarget: "1080p" | "1440p" | "2160p";
  settings: EnhanceSettings;
}

export interface VideoMeta {
  name: string;
  width: number;
  height: number;
  duration: number;
  sizeBytes: number;
  type: string;
  isSample: boolean;
  sampleId?: string;
}

export interface ExportProgress {
  status: "idle" | "preparing" | "encoding" | "finalizing" | "done" | "error" | "cancelled";
  percent: number;
  currentTime: number;
  duration: number;
  etaSeconds: number;
  bytesWritten: number;
  mimeType: string;
  outputUrl?: string;
  outputName?: string;
  outputWidth?: number;
  outputHeight?: number;
  errorMessage?: string;
}
