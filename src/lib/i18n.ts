import type { Language } from "../types";

export const COPY: Record<
  Language,
  {
    navStudio: string;
    navPresets: string;
    navGuide: string;
    uploadVideo: string;
    exportVideo: string;
    replaceVideo: string;
    demoBanner: string;
    demoCta: string;
    originalLabel: string;
    enhancedLabel: string;
    viewSplit: string;
    viewSide: string;
    viewEnhanced: string;
    viewOriginal: string;
    autoEnhance: string;
    analyzing: string;
    resetAll: string;
    saveFrame: string;
    savePreset: string;
    presetsTitle: string;
    tabEnhance: string;
    tabAdjust: string;
    tabFilters: string;
    tabEffects: string;
    tabAnimate: string;
    tabText: string;
    tabExport: string;
    detailGroup: string;
    toneGroup: string;
    colorGroup: string;
    finishGroup: string;
    sharpness: string;
    denoise: string;
    deblock: string;
    clarity: string;
    exposure: string;
    contrast: string;
    shadows: string;
    highlights: string;
    saturation: string;
    vibrance: string;
    temperature: string;
    tint: string;
    fade: string;
    grain: string;
    vignette: string;
    filterIntensity: string;
    effectIntensity: string;
    effectSpeed: string;
    animIn: string;
    animOut: string;
    animCombo: string;
    animDuration: string;
    speedLabel: string;
    transformGroup: string;
    rotate: string;
    flipH: string;
    flipV: string;
    aspectLabel: string;
    trimLabel: string;
    trimStart: string;
    trimEnd: string;
    textEnable: string;
    textContent: string;
    textStyle: string;
    textPosition: string;
    textSize: string;
    textColor: string;
    textAnim: string;
    targetResolution: string;
    frameRate: string;
    qualityBitrate: string;
    qualityStandard: string;
    qualityHigh: string;
    qualityUltra: string;
    startExport: string;
    cancelExport: string;
    downloadReady: string;
    downloadFile: string;
    exportNote: string;
    dropTitle: string;
    dropSubtitle: string;
    aiResultTitle: string;
    detectedIssues: string;
    applyTarget: string;
    guideHeading: string;
    guideSub: string;
    steps: { title: string; desc: string }[];
    customPresetPrompt: string;
    save: string;
    cancel: string;
    fit: string;
    deletePreset: string;
  }
> = {
  en: {
    navStudio: "Studio",
    navPresets: "Presets",
    navGuide: "How It Works",
    uploadVideo: "Upload Video",
    exportVideo: "Export Video",
    replaceVideo: "Change Video",
    demoBanner: "Previewing sample low-light clip",
    demoCta: "Upload your own video",
    originalLabel: "Original",
    enhancedLabel: "Edited",
    viewSplit: "Split",
    viewSide: "Side by Side",
    viewEnhanced: "Edited",
    viewOriginal: "Original",
    autoEnhance: "AI Auto-Enhance",
    analyzing: "Analyzing frame...",
    resetAll: "Reset All",
    saveFrame: "Save PNG",
    savePreset: "Save Preset",
    presetsTitle: "One-Click Restoration Presets",
    tabEnhance: "Enhance",
    tabAdjust: "Adjust",
    tabFilters: "Filters",
    tabEffects: "Effects",
    tabAnimate: "Animate",
    tabText: "Text",
    tabExport: "Export",
    detailGroup: "Clarity & Cleanup",
    toneGroup: "Light & HDR Recovery",
    colorGroup: "Color Balance",
    finishGroup: "Film & Finish",
    sharpness: "Sharpness",
    denoise: "Noise Reduction",
    deblock: "Artifact Cleanup",
    clarity: "Local Clarity",
    exposure: "Exposure",
    contrast: "Contrast",
    shadows: "Shadow Lift",
    highlights: "Highlights",
    saturation: "Saturation",
    vibrance: "Vibrance (Skin-Safe)",
    temperature: "Warmth",
    tint: "Tint",
    fade: "Fade",
    grain: "Film Grain",
    vignette: "Vignette",
    filterIntensity: "Filter Strength",
    effectIntensity: "Effect Strength",
    effectSpeed: "Effect Speed",
    animIn: "In Animation",
    animOut: "Out Animation",
    animCombo: "Combo Motion",
    animDuration: "Animation Duration",
    speedLabel: "Playback Speed",
    transformGroup: "Transform & Crop",
    rotate: "Rotate 90°",
    flipH: "Flip H",
    flipV: "Flip V",
    aspectLabel: "Canvas Ratio",
    trimLabel: "Trim Clip",
    trimStart: "Start",
    trimEnd: "End",
    textEnable: "Show Text Overlay",
    textContent: "Caption / Title",
    textStyle: "Text Style",
    textPosition: "Position",
    textSize: "Size",
    textColor: "Color",
    textAnim: "Text Animation",
    targetResolution: "Output Resolution",
    frameRate: "Frame Rate",
    qualityBitrate: "Bitrate Quality",
    qualityStandard: "Standard",
    qualityHigh: "High",
    qualityUltra: "Ultra",
    startExport: "Render & Export Video",
    cancelExport: "Cancel Export",
    downloadReady: "Your edited HD video is ready",
    downloadFile: "Download Video",
    exportNote: "All enhancements, filters, effects, animations, text, and audio export privately in your browser.",
    dropTitle: "Drop your video here",
    dropSubtitle: "Supports MP4, WebM, MOV, and M4V",
    aiResultTitle: "AI Frame Diagnosis",
    detectedIssues: "Detected issues",
    applyTarget: "Switch output to",
    guideHeading: "Enhance & Edit Like a Pro Studio",
    guideSub: "Every frame runs through a real-time GPU restoration and CapCut-style editing pipeline directly on your device.",
    steps: [
      {
        title: "01. Restore low-quality footage",
        desc: "Drop in any blurry phone clip. Remove grain, lift dark shadows, recover details, and run AI Auto-Enhance in one click.",
      },
      {
        title: "02. Add filters, effects & motion",
        desc: "Grade with 12 cinematic filters, apply animated Glitch/VHS/Glow effects, trim, adjust speed, crop to 9:16 Reels, and add animated text.",
      },
      {
        title: "03. Export crisp HD & 4K with audio",
        desc: "Render straight to 1080p, 2K, or 4K with every edit and your original audio track preserved privately in your browser.",
      },
    ],
    customPresetPrompt: "Name this custom preset",
    save: "Save",
    cancel: "Cancel",
    fit: "Fit",
    deletePreset: "Delete preset",
  },
  hi: {
    navStudio: "Studio",
    navPresets: "Presets",
    navGuide: "Kaise Kaam Kare",
    uploadVideo: "Video Upload Karein",
    exportVideo: "Video Export Karein",
    replaceVideo: "Video Badlein",
    demoBanner: "Demo clip chal raha hai",
    demoCta: "Apna video lagayein",
    originalLabel: "Original",
    enhancedLabel: "Edited HD",
    viewSplit: "Split",
    viewSide: "Side by Side",
    viewEnhanced: "Edited",
    viewOriginal: "Original",
    autoEnhance: "AI Auto-Enhance",
    analyzing: "Frame check ho raha hai...",
    resetAll: "Reset All",
    saveFrame: "Photo Save",
    savePreset: "Preset Save",
    presetsTitle: "One-Click Quality Presets",
    tabEnhance: "Enhance",
    tabAdjust: "Adjust",
    tabFilters: "Filters",
    tabEffects: "Effects",
    tabAnimate: "Animate",
    tabText: "Text",
    tabExport: "Export",
    detailGroup: "Detail aur Safai",
    toneGroup: "Roshni aur HDR",
    colorGroup: "Color Balance",
    finishGroup: "Film aur Finish",
    sharpness: "Sharpness",
    denoise: "Noise / Grain Hatao",
    deblock: "Blur / Block Cleanup",
    clarity: "Clarity (HD Depth)",
    exposure: "Brightness",
    contrast: "Contrast",
    shadows: "Andhera Light Karo",
    highlights: "Highlights Control",
    saturation: "Color Depth",
    vibrance: "Natural Vibrance",
    temperature: "Warmth / Tone",
    tint: "Tint",
    fade: "Fade Look",
    grain: "Film Grain",
    vignette: "Vignette (Edge Dark)",
    filterIntensity: "Filter Strength",
    effectIntensity: "Effect Strength",
    effectSpeed: "Effect Speed",
    animIn: "In Animation",
    animOut: "Out Animation",
    animCombo: "Combo Motion",
    animDuration: "Animation Time",
    speedLabel: "Video Speed",
    transformGroup: "Rotate, Flip & Crop",
    rotate: "Rotate 90°",
    flipH: "Flip H",
    flipV: "Flip V",
    aspectLabel: "Size / Ratio",
    trimLabel: "Video Cut / Trim",
    trimStart: "Shuru",
    trimEnd: "Aakhri",
    textEnable: "Text Overlay Dikhao",
    textContent: "Apna Text Likhein",
    textStyle: "Text Style",
    textPosition: "Jagah (Position)",
    textSize: "Size",
    textColor: "Color",
    textAnim: "Text Animation",
    targetResolution: "Output Quality",
    frameRate: "Frame Rate (FPS)",
    qualityBitrate: "Video Bitrate",
    qualityStandard: "Normal",
    qualityHigh: "High",
    qualityUltra: "Ultra",
    startExport: "HD Video Export Karein",
    cancelExport: "Export Rokein",
    downloadReady: "Aapka edited HD video taiyaar hai",
    downloadFile: "Download Karein",
    exportNote: "Sabhi enhance, filters, effects, animation, text aur original audio browser mein hi save hote hain.",
    dropTitle: "Yahan video drop karein",
    dropSubtitle: "MP4, WebM, MOV, aur M4V supported hai",
    aiResultTitle: "AI Frame Analysis",
    detectedIssues: "Kya kami mili",
    applyTarget: "Output set karein:",
    guideHeading: "CapCut Jaisi Full Editing aur HD Quality",
    guideSub: "Ek hi jagah video saaf karein, filters aur effects lagayein, animation & text jodein, aur HD/4K mein export karein.",
    steps: [
      {
        title: "01. Low quality video saaf karein",
        desc: "Koi bhi blur ya dark phone video upload karein. Noise hatayein, clarity badhayein, aur AI Auto-Enhance se instant HD banayein.",
      },
      {
        title: "02. Filter, Effect, Animation & Text",
        desc: "12 cinema filters, Glitch/VHS/Glow effects, trim, speed control, 9:16 Reels crop aur stylish text overlay lagayein.",
      },
      {
        title: "03. Original Audio ke saath Export",
        desc: "1080p, 2K ya 4K resolution chunein aur sabhi edits ke saath apna video seedha device par download kar lein.",
      },
    ],
    customPresetPrompt: "Apne preset ka naam likhein",
    save: "Save",
    cancel: "Cancel",
    fit: "Fit",
    deletePreset: "Preset hatayein",
  },
};

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}
