import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Download,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  RotateCw,
  Save,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Type,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import type {
  AnalysisResult,
  ColorWheelVector,
  DirectorResult,
  EditConfig,
  EnhanceSettings,
  ExportFps,
  ExportProgress,
  ExportQuality,
  GradeSnapshot,
  Language,
  TargetResolution,
  TextAnimation,
  TextPosition,
  VideoMeta,
} from "../types";
import {
  DEFAULT_SETTINGS,
  estimateBitrateBps,
  TARGET_RESOLUTIONS,
} from "../lib/presets";
import {
  ASPECT_RATIOS,
  COMBO_ANIMATIONS,
  computeAspectOutputDimensions,
  EFFECT_CATALOG,
  FILTER_CATALOG,
  IN_ANIMATIONS,
  OUT_ANIMATIONS,
  TEXT_STYLES,
} from "../lib/editPresets";
import { COPY, formatBytes, formatTimecode } from "../lib/i18n";
import { PRO_RESOLUTIONS, PRO_TABS, SUBSCRIPTION_CONFIG } from "../lib/subscription";
import { StudioSlider } from "./StudioSlider";
import { ProStudioTab } from "./ProStudioTab";

export type PanelTab =
  | "enhance"
  | "pro"
  | "adjust"
  | "filters"
  | "effects"
  | "animate"
  | "text"
  | "export";

interface ControlPanelProps {
  activeTab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  settings: EnhanceSettings;
  editConfig: EditConfig;
  onChangeSetting: (key: keyof EnhanceSettings, value: number) => void;
  onChangeWheel: (wheel: "lift" | "gamma" | "gain", value: ColorWheelVector) => void;
  onEditConfigChange: (patch: Partial<EditConfig>) => void;
  onApplyDirectorResult: (result: DirectorResult, applyCaption: boolean) => void;
  onResetAll: () => void;
  onApplyUltraRescue: () => void;
  onSaveCustomPreset: (name: string) => void;
  targetResolution: TargetResolution;
  onTargetResolutionChange: (target: TargetResolution) => void;
  fps: ExportFps;
  onFpsChange: (fps: ExportFps) => void;
  quality: ExportQuality;
  onQualityChange: (q: ExportQuality) => void;
  meta: VideoMeta;
  language: Language;
  isAnalyzing: boolean;
  analysisError: string | null;
  analysisResult: AnalysisResult | null;
  onAutoEnhance: () => void;
  onDismissAnalysis: () => void;
  exportProgress: ExportProgress;
  onStartExport: () => void;
  onCancelExport: () => void;
  previewCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  captureRef: React.MutableRefObject<(() => { dataUrl: string; width: number; height: number } | null) | null>;
  snapshots: { A: GradeSnapshot | null; B: GradeSnapshot | null };
  onSaveSnapshot: (slot: "A" | "B") => void;
  onLoadSnapshot: (slot: "A" | "B") => void;
  isPro: boolean;
  authToken: string | null;
  onOpenPaywall: (featureName: string) => void;
}

const TEXT_COLORS = ["#FFFFFF", "#FDE047", "#F5A623", "#38BDF8", "#F472B6", "#4ADE80", "#0B0C0E"];

export function ControlPanel({
  activeTab,
  onTabChange,
  settings,
  editConfig,
  onChangeSetting,
  onChangeWheel,
  onEditConfigChange,
  onApplyDirectorResult,
  onResetAll,
  onApplyUltraRescue,
  onSaveCustomPreset,
  targetResolution,
  onTargetResolutionChange,
  fps,
  onFpsChange,
  quality,
  onQualityChange,
  meta,
  language,
  isAnalyzing,
  analysisError,
  analysisResult,
  onAutoEnhance,
  onDismissAnalysis,
  exportProgress,
  onStartExport,
  onCancelExport,
  previewCanvasRef,
  captureRef,
  snapshots,
  onSaveSnapshot,
  onLoadSnapshot,
  isPro,
  authToken,
  onOpenPaywall,
}: ControlPanelProps) {
  const t = COPY[language];
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const handleShareVideo = async () => {
    if (!exportProgress.outputUrl || isSharing) return;
    setShareNote(null);
    setIsSharing(true);
    try {
      const response = await fetch(exportProgress.outputUrl);
      const blob = await response.blob();
      const fileName = exportProgress.outputName || "clearframe-edited.webm";
      const file = new File([blob], fileName, { type: blob.type || exportProgress.mimeType || "video/webm" });

      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        await navigator.share({
          files: [file],
          title: "ClearFrame HD Video",
        });
      } else {
        const a = document.createElement("a");
        a.href = exportProgress.outputUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setShareNote(
          language === "hi"
            ? "Is browser mein direct share band hai — video download ho gayi."
            : "Direct share is unavailable here — video downloaded instead."
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // User cancelled share sheet
      } else {
        setShareNote(
          language === "hi"
            ? "Share nahi ho saka. Download button se save karein."
            : "Could not share video. Use Download to save it."
        );
      }
    } finally {
      setIsSharing(false);
    }
  };

  const outDims = computeAspectOutputDimensions(
    meta.width,
    meta.height,
    editConfig.rotation,
    editConfig.aspectRatio,
    targetResolution
  );

  const rawDuration = Math.max(0.5, meta.duration || 6);
  const trimEnd = editConfig.trimEnd > editConfig.trimStart && editConfig.trimEnd <= rawDuration ? editConfig.trimEnd : rawDuration;
  const clipDuration = Math.max(0.3, (trimEnd - editConfig.trimStart) / Math.max(0.25, editConfig.speed || 1));

  const estBitrate = estimateBitrateBps(outDims.width, outDims.height, fps, quality);
  const estSizeBytes = (estBitrate / 8) * clipDuration;

  const isExporting =
    exportProgress.status === "preparing" ||
    exportProgress.status === "encoding" ||
    exportProgress.status === "finalizing";

  const handleConfirmSavePreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setPresetName("");
    setShowSaveInput(false);
  };

  const tabs: { id: PanelTab; label: string; icon: typeof Sparkles }[] = [
    { id: "pro", label: "Pro Lab", icon: Crown },
    { id: "enhance", label: t.tabEnhance, icon: Sparkles },
    { id: "adjust", label: t.tabAdjust, icon: SlidersHorizontal },
    { id: "filters", label: t.tabFilters, icon: Palette },
    { id: "effects", label: t.tabEffects, icon: Zap },
    { id: "animate", label: t.tabAnimate, icon: Film },
    { id: "text", label: t.tabText, icon: Type },
    { id: "export", label: t.tabExport, icon: Download },
  ];

  const updateTextOverlay = (patch: Partial<EditConfig["textOverlay"]>) => {
    onEditConfigChange({ textOverlay: { ...editConfig.textOverlay, ...patch } });
  };

  return (
    <aside className="flex flex-col bg-[#121417] border border-white/[0.08] rounded-xl overflow-hidden h-full">
      {/* AI Auto-Enhance Action Header */}
      <div className="p-3.5 border-b border-white/[0.08] space-y-2.5">
        {isPro ? (
          <button
            type="button"
            onClick={onAutoEnhance}
            disabled={isAnalyzing}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] disabled:opacity-65 text-[#0B0C0E] font-semibold text-sm transition-colors cursor-pointer disabled:cursor-wait"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.analyzing}
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                {t.autoEnhance}
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenPaywall(t.autoEnhance)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1C2026] hover:bg-[#252B33] border border-[#F5A623]/40 text-[#FCD34D] font-semibold text-sm transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {t.autoEnhance} · ₹{SUBSCRIPTION_CONFIG.priceInr}
            </span>
          </button>
        )}

        {analysisError && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">{analysisError}</div>
            <button type="button" onClick={onDismissAnalysis} aria-label="Dismiss error" className="text-red-300/70 hover:text-red-200 shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {analysisResult && !analysisError && (
          <div className="p-2.5 rounded-lg bg-[#171A1F] border border-[#F5A623]/25 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F5A623] truncate">
                {t.aiResultTitle} · {analysisResult.sceneType}
              </span>
              <button type="button" onClick={onDismissAnalysis} aria-label="Dismiss diagnosis" className="text-neutral-500 hover:text-neutral-300">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-neutral-300 leading-relaxed">{analysisResult.summary}</p>
            {analysisResult.issues.length > 0 && (
              <p className="text-neutral-400 leading-relaxed">
                <span className="text-neutral-200 font-medium">{t.detectedIssues}: </span>
                {analysisResult.issues.join(" · ")}
              </p>
            )}
            {analysisResult.recommendedTarget !== targetResolution && (
              <button
                type="button"
                onClick={() => onTargetResolutionChange(analysisResult.recommendedTarget)}
                className="text-[#F5A623] hover:text-[#FCD34D] font-medium"
              >
                {t.applyTarget} {analysisResult.recommendedTarget.toUpperCase()}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Editing Tab Bar */}
      <div className="flex items-center gap-1 p-1.5 bg-[#0E1013] border-b border-white/[0.08] overflow-x-auto studio-scroll">
        {tabs.map((tab) => {
          const isLocked = !isPro && PRO_TABS.has(tab.id);
          const active = activeTab === tab.id && !isLocked;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isLocked) {
                  onOpenPaywall(tab.label);
                  return;
                }
                onTabChange(tab.id);
              }}
              className={`relative flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 min-w-[56px] rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? "bg-[#1C2026] text-[#F5A623]"
                  : isLocked
                    ? "text-neutral-500 hover:text-neutral-300 hover:bg-white/[0.03]"
                    : "text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.03]"
              }`}
            >
              <span className="flex items-center gap-0.5">
                <Icon className="w-3.5 h-3.5" />
                {isLocked && <Lock className="w-2.5 h-2.5 text-[#F5A623]/80" />}
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5 max-h-[540px] lg:max-h-[520px]">
        {activeTab === "pro" && (
          <ProStudioTab
            settings={settings}
            editConfig={editConfig}
            language={language}
            previewCanvasRef={previewCanvasRef}
            captureRef={captureRef}
            onChangeWheel={onChangeWheel}
            onEditConfigChange={onEditConfigChange}
            onApplyDirectorResult={onApplyDirectorResult}
            snapshots={snapshots}
            onSaveSnapshot={onSaveSnapshot}
            onLoadSnapshot={onLoadSnapshot}
            authToken={authToken}
          />
        )}

        {activeTab === "enhance" && (
          <div className="space-y-5">
            {/* Low-Quality Video Super-Rescue Engine */}
            <div className="p-3 rounded-lg bg-[#171A1F] border border-[#F5A623]/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {language === "hi" ? "Low-Quality Rescue Engine" : "Low-Quality Rescue Engine"}
                </span>
                <span className="text-[10px] font-mono-tabular text-[#F5A623]">144p–480p → HD</span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#0E1013] rounded-md border border-white/[0.08]">
                {(
                  [
                    { id: 0 as const, label: language === "hi" ? "Normal" : "Normal" },
                    { id: 1 as const, label: language === "hi" ? "Strong" : "Strong" },
                    { id: 2 as const, label: language === "hi" ? "Maximum" : "Max" },
                  ]
                ).map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onEditConfigChange({ rescueLevel: lvl.id })}
                    className={`py-1.5 rounded text-[11px] font-medium transition-colors ${
                      editConfig.rescueLevel === lvl.id
                        ? "bg-[#23272F] text-[#F5A623]"
                        : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onApplyUltraRescue}
                className="w-full py-2 px-3 rounded-md bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border border-[#F5A623]/45 text-[#FCD34D] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {language === "hi" ? "1-Click Ultra HD Fix Lagayein" : "Apply 1-Click Ultra HD Fix"}
              </button>
            </div>

            <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.detailGroup}</h3>
            <StudioSlider id="sl-sharpness" label={t.sharpness} value={settings.sharpness} min={0} max={100} defaultValue={DEFAULT_SETTINGS.sharpness} onChange={(v) => onChangeSetting("sharpness", v)} />
            <StudioSlider id="sl-denoise" label={t.denoise} value={settings.denoise} min={0} max={100} defaultValue={DEFAULT_SETTINGS.denoise} onChange={(v) => onChangeSetting("denoise", v)} />
            <StudioSlider id="sl-deblock" label={t.deblock} value={settings.deblock} min={0} max={100} defaultValue={DEFAULT_SETTINGS.deblock} onChange={(v) => onChangeSetting("deblock", v)} />
            <StudioSlider id="sl-clarity" label={t.clarity} value={settings.clarity} min={0} max={100} defaultValue={DEFAULT_SETTINGS.clarity} onChange={(v) => onChangeSetting("clarity", v)} />

            <div className="pt-4 border-t border-white/[0.08] space-y-3">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.targetResolution}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {TARGET_RESOLUTIONS.map((res) => {
                  const locked = !isPro && PRO_RESOLUTIONS.has(res.id);
                  const active = targetResolution === res.id && !locked;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          onOpenPaywall(`${res.label} Export`);
                          return;
                        }
                        onTargetResolutionChange(res.id);
                      }}
                      className={`inline-flex items-center justify-between gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap text-left ${
                        active
                          ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                          : locked
                            ? "bg-[#171A1F] border-white/[0.06] text-neutral-500 hover:text-neutral-300"
                            : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                      }`}
                    >
                      <span>{res.label}</span>
                      {locked && <Lock className="w-3 h-3 text-[#F5A623]/80 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <p className="font-mono-tabular text-xs text-neutral-400">{outDims.width} × {outDims.height} px</p>
            </div>
          </div>
        )}

        {activeTab === "adjust" && (
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.toneGroup}</h3>
            <StudioSlider id="sl-exp" label={t.exposure} value={settings.exposure} min={-50} max={50} onChange={(v) => onChangeSetting("exposure", v)} />
            <StudioSlider id="sl-con" label={t.contrast} value={settings.contrast} min={-30} max={60} onChange={(v) => onChangeSetting("contrast", v)} />
            <StudioSlider id="sl-shd" label={t.shadows} value={settings.shadows} min={0} max={100} onChange={(v) => onChangeSetting("shadows", v)} />
            <StudioSlider id="sl-hil" label={t.highlights} value={settings.highlights} min={-50} max={50} onChange={(v) => onChangeSetting("highlights", v)} />

            <div className="pt-3 border-t border-white/[0.08] space-y-4">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.colorGroup}</h3>
              <StudioSlider id="sl-sat" label={t.saturation} value={settings.saturation} min={-40} max={60} onChange={(v) => onChangeSetting("saturation", v)} />
              <StudioSlider id="sl-vib" label={t.vibrance} value={settings.vibrance} min={-20} max={60} onChange={(v) => onChangeSetting("vibrance", v)} />
              <StudioSlider id="sl-tmp" label={t.temperature} value={settings.temperature} min={-40} max={40} onChange={(v) => onChangeSetting("temperature", v)} />
              <StudioSlider id="sl-tnt" label={t.tint} value={settings.tint} min={-40} max={40} onChange={(v) => onChangeSetting("tint", v)} />
            </div>

            <div className="pt-3 border-t border-white/[0.08] space-y-4">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.finishGroup}</h3>
              <StudioSlider id="sl-fade" label={t.fade} value={settings.fade} min={0} max={100} onChange={(v) => onChangeSetting("fade", v)} />
              <StudioSlider id="sl-grain" label={t.grain} value={settings.grain} min={0} max={100} onChange={(v) => onChangeSetting("grain", v)} />
              <StudioSlider id="sl-vig" label={t.vignette} value={settings.vignette} min={0} max={100} onChange={(v) => onChangeSetting("vignette", v)} />
            </div>
          </div>
        )}

        {activeTab === "filters" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {FILTER_CATALOG.map((flt) => {
                const active = editConfig.filterId === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => onEditConfigChange({ filterId: flt.id })}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors ${
                      active
                        ? "bg-[#1C2026] border-[#F5A623]/70 text-white"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-md shrink-0 border border-white/10"
                      style={{ background: flt.swatch }}
                    />
                    <span className="text-xs font-medium truncate">
                      {language === "hi" ? flt.nameHi : flt.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {editConfig.filterId !== "none" && (
              <div className="pt-3 border-t border-white/[0.08]">
                <StudioSlider
                  id="sl-flt-int"
                  label={t.filterIntensity}
                  value={editConfig.filterIntensity}
                  min={0}
                  max={100}
                  defaultValue={85}
                  unit="%"
                  onChange={(v) => onEditConfigChange({ filterIntensity: v })}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === "effects" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {EFFECT_CATALOG.map((eff) => {
                const active = editConfig.effectId === eff.id;
                return (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => onEditConfigChange({ effectId: eff.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? "bg-[#F5A623]/12 border-[#F5A623]/70 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {language === "hi" ? eff.nameHi : eff.name}
                    </div>
                    <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                      {language === "hi" ? eff.descHi : eff.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {editConfig.effectId !== "none" && (
              <div className="pt-3 border-t border-white/[0.08] space-y-4">
                <StudioSlider
                  id="sl-eff-int"
                  label={t.effectIntensity}
                  value={editConfig.effectIntensity}
                  min={0}
                  max={100}
                  defaultValue={65}
                  unit="%"
                  onChange={(v) => onEditConfigChange({ effectIntensity: v })}
                />
                <StudioSlider
                  id="sl-eff-spd"
                  label={t.effectSpeed}
                  value={Math.round(editConfig.effectSpeed * 100)}
                  min={50}
                  max={250}
                  defaultValue={100}
                  unit="%"
                  onChange={(v) => onEditConfigChange({ effectSpeed: v / 100 })}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === "animate" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.animIn}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {IN_ANIMATIONS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => onEditConfigChange({ inAnimation: anim.id })}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors text-left truncate ${
                      editConfig.inAnimation === anim.id
                        ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    {language === "hi" ? anim.nameHi : anim.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-white/[0.08]">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.animOut}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {OUT_ANIMATIONS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => onEditConfigChange({ outAnimation: anim.id })}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors text-left truncate ${
                      editConfig.outAnimation === anim.id
                        ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    {language === "hi" ? anim.nameHi : anim.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-white/[0.08]">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.animCombo}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {COMBO_ANIMATIONS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => onEditConfigChange({ comboAnimation: anim.id })}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors text-left truncate ${
                      editConfig.comboAnimation === anim.id
                        ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    {language === "hi" ? anim.nameHi : anim.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] space-y-4">
              <StudioSlider
                id="sl-anim-dur"
                label={t.animDuration}
                value={Math.round(editConfig.animationDuration * 10)}
                min={3}
                max={30}
                defaultValue={10}
                unit=" (0.1s)"
                onChange={(v) => onEditConfigChange({ animationDuration: v / 10 })}
              />
              <StudioSlider
                id="sl-speed"
                label={t.speedLabel}
                value={Math.round(editConfig.speed * 100)}
                min={25}
                max={250}
                defaultValue={100}
                unit="%"
                onChange={(v) => onEditConfigChange({ speed: v / 100 })}
              />
            </div>

            {/* Transform & Aspect Ratio Crop */}
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.transformGroup}</h3>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onEditConfigChange({
                      rotation: (((editConfig.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                    })
                  }
                  className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-[#171A1F] border border-white/[0.08] text-xs font-medium text-neutral-200 hover:border-white/25 transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  {editConfig.rotation}°
                </button>
                <button
                  type="button"
                  onClick={() => onEditConfigChange({ flipX: !editConfig.flipX })}
                  className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                    editConfig.flipX
                      ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                      : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/25"
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  {t.flipH}
                </button>
                <button
                  type="button"
                  onClick={() => onEditConfigChange({ flipY: !editConfig.flipY })}
                  className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                    editConfig.flipY
                      ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                      : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/25"
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  {t.flipV}
                </button>
              </div>

              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide pt-1">{t.aspectLabel}</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECT_RATIOS.map((ar) => {
                  const active = editConfig.aspectRatio === ar.id;
                  return (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => onEditConfigChange({ aspectRatio: ar.id })}
                      className={`py-2 px-2 rounded-lg border text-center transition-colors ${
                        active
                          ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                          : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                      }`}
                    >
                      <div className="text-xs font-mono-tabular font-semibold">{ar.label}</div>
                      <div className="text-[10px] text-neutral-400">{ar.note}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === "text" && (
          <div className="space-y-4">
            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#171A1F] border border-white/[0.08] cursor-pointer">
              <span className="text-xs font-semibold text-white">{t.textEnable}</span>
              <input
                type="checkbox"
                checked={editConfig.textOverlay.enabled}
                onChange={(e) => updateTextOverlay({ enabled: e.target.checked })}
                className="w-4 h-4 accent-[#F5A623]"
              />
            </label>

            <div className="space-y-1.5">
              <label htmlFor="overlay-text-input" className="text-xs font-semibold text-neutral-400">
                {t.textContent}
              </label>
              <input
                id="overlay-text-input"
                type="text"
                value={editConfig.textOverlay.content}
                onChange={(e) => updateTextOverlay({ content: e.target.value, enabled: true })}
                placeholder="Write caption or title..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#171A1F] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5A623]"
              />
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400">{t.textStyle}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {TEXT_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updateTextOverlay({ style: st.id, enabled: true })}
                    className={`py-2 px-2.5 rounded-md text-xs font-medium border text-left transition-colors ${
                      editConfig.textOverlay.style === st.id
                        ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    {language === "hi" ? st.nameHi : st.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400">{t.textPosition}</h3>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0E1013] rounded-lg border border-white/[0.08]">
                {(["top", "center", "bottom"] as TextPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => updateTextOverlay({ position: pos, enabled: true })}
                    className={`py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                      editConfig.textOverlay.position === pos
                        ? "bg-[#1C2026] text-white"
                        : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <StudioSlider
              id="sl-txt-size"
              label={t.textSize}
              value={editConfig.textOverlay.fontSize}
              min={18}
              max={92}
              defaultValue={44}
              unit="px"
              onChange={(v) => updateTextOverlay({ fontSize: v, enabled: true })}
            />

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400">{t.textColor}</h3>
              <div className="flex items-center gap-2">
                {TEXT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => updateTextOverlay({ color: hex, enabled: true })}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      editConfig.textOverlay.color === hex
                        ? "border-[#F5A623] scale-110"
                        : "border-white/20 hover:scale-105"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400">{t.textAnim}</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {(["none", "fade", "slide-up", "pulse", "typewriter"] as TextAnimation[]).map((an) => (
                  <button
                    key={an}
                    type="button"
                    onClick={() => updateTextOverlay({ animation: an, enabled: true })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium capitalize border transition-colors ${
                      editConfig.textOverlay.animation === an
                        ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                        : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                    }`}
                  >
                    {an}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "export" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.targetResolution}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {TARGET_RESOLUTIONS.map((res) => {
                  const locked = !isPro && PRO_RESOLUTIONS.has(res.id);
                  const active = targetResolution === res.id && !locked;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => {
                        if (locked) {
                          onOpenPaywall(`${res.label} Export`);
                          return;
                        }
                        onTargetResolutionChange(res.id);
                      }}
                      className={`inline-flex items-center justify-between gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap text-left disabled:opacity-50 ${
                        active
                          ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                          : locked
                            ? "bg-[#171A1F] border-white/[0.06] text-neutral-500 hover:text-neutral-300"
                            : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                      }`}
                    >
                      <span>{res.label}</span>
                      {locked && <Lock className="w-3 h-3 text-[#F5A623]/80 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.frameRate}</h3>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0E1013] rounded-lg border border-white/[0.08]">
                {([24, 30, 60] as ExportFps[]).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    disabled={isExporting}
                    onClick={() => onFpsChange(rate)}
                    className={`py-1.5 rounded-md text-xs font-mono-tabular font-medium transition-colors disabled:opacity-50 ${
                      fps === rate ? "bg-[#1C2026] text-white" : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {rate} fps
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 tracking-wide">{t.qualityBitrate}</h3>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0E1013] rounded-lg border border-white/[0.08]">
                {(
                  [
                    { id: "standard", label: t.qualityStandard },
                    { id: "high", label: t.qualityHigh },
                    { id: "ultra", label: t.qualityUltra },
                  ] as const
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => onQualityChange(q.id)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50 ${
                      quality === q.id ? "bg-[#1C2026] text-white" : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="py-3 border-y border-white/[0.08] space-y-1.5 text-xs font-mono-tabular">
              <div className="flex justify-between text-neutral-400">
                <span className="font-sans">Output</span>
                <span className="text-neutral-200">{outDims.width} × {outDims.height} · {fps} fps</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span className="font-sans">Clip length</span>
                <span className="text-neutral-200">{formatTimecode(clipDuration)} ({editConfig.speed}x)</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span className="font-sans">Target bitrate</span>
                <span className="text-neutral-200">{(estBitrate / 1_000_000).toFixed(1)} Mbps</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span className="font-sans">Est. size</span>
                <span className="text-neutral-200">~{formatBytes(estSizeBytes)}</span>
              </div>
            </div>

            {!isExporting ? (
              <button
                type="button"
                onClick={onStartExport}
                className="w-full py-2.5 px-4 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] font-semibold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                {t.startExport}
              </button>
            ) : (
              <div className="space-y-3 p-3.5 rounded-lg bg-[#171A1F] border border-white/[0.08]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-200 font-medium capitalize">{exportProgress.status}...</span>
                  <span className="font-mono-tabular text-[#F5A623]">{Math.round(exportProgress.percent)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#F5A623] transition-all duration-150" style={{ width: `${Math.max(2, exportProgress.percent)}%` }} />
                </div>
                <div className="flex justify-between text-[11px] font-mono-tabular text-neutral-400">
                  <span>{formatTimecode(exportProgress.currentTime)} / {formatTimecode(exportProgress.duration)}</span>
                  <span>{formatBytes(exportProgress.bytesWritten)}</span>
                </div>
                <button
                  type="button"
                  onClick={onCancelExport}
                  className="w-full py-2 rounded-md border border-white/15 text-xs font-medium text-neutral-300 hover:text-white hover:border-white/30 transition-colors"
                >
                  {t.cancelExport}
                </button>
              </div>
            )}

            {exportProgress.status === "done" && exportProgress.outputUrl && (
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.downloadReady}</span>
                </div>
                <p className="text-[11px] font-mono-tabular text-neutral-300">
                  {exportProgress.outputWidth}×{exportProgress.outputHeight} · {formatBytes(exportProgress.bytesWritten)}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={exportProgress.outputUrl}
                    download={exportProgress.outputName || "clearframe-edited.webm"}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#052E16] font-semibold text-xs transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.downloadFile}
                  </a>
                  <button
                    type="button"
                    disabled={isSharing}
                    onClick={handleShareVideo}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#1C2026] hover:bg-[#252B33] border border-emerald-500/40 text-emerald-200 font-semibold text-xs transition-colors disabled:opacity-60"
                  >
                    {isSharing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                    {language === "hi" ? "Share Video" : "Share Video"}
                  </button>
                </div>
                {shareNote && <p className="text-[11px] text-emerald-200/80 leading-snug">{shareNote}</p>}
              </div>
            )}

            {exportProgress.status === "error" && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{exportProgress.errorMessage || "Export failed."}</span>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-neutral-500">{t.exportNote}</p>
          </div>
        )}
      </div>

      {/* Footer utility bar: Reset All & Save Preset */}
      <div className="p-3 border-t border-white/[0.08] bg-[#0E1013]">
        {showSaveInput ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirmSavePreset();
                if (e.key === "Escape") setShowSaveInput(false);
              }}
              placeholder={t.customPresetPrompt}
              autoFocus
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md bg-[#171A1F] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5A623]"
            />
            <button type="button" onClick={handleConfirmSavePreset} className="px-2.5 py-1.5 rounded-md bg-[#F5A623] text-[#0B0C0E] font-semibold text-xs shrink-0">
              {t.save}
            </button>
            <button type="button" onClick={() => setShowSaveInput(false)} className="px-2 py-1.5 text-xs text-neutral-400 hover:text-white shrink-0">
              {t.cancel}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-400 hover:text-white hover:bg-white/[0.05] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetAll}
            </button>
            <button
              type="button"
              onClick={() => setShowSaveInput(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-300 hover:text-[#F5A623] hover:bg-white/[0.05] transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              {t.savePreset}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
