import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Lock, Unlock, Upload } from "lucide-react";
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
  Preset,
  TargetResolution,
  VideoMeta,
  ViewMode,
} from "./types";
import {
  BUILTIN_PRESETS,
  DEFAULT_SETTINGS,
  INITIAL_BALANCED_SETTINGS,
  loadCustomPresets,
  SAMPLE_SCENES,
  saveCustomPresets,
  ULTRA_RESCUE_SETTINGS,
} from "./lib/presets";
import { DEFAULT_EDIT_CONFIG } from "./lib/editPresets";
import { COPY } from "./lib/i18n";
import { SUBSCRIPTION_CONFIG } from "./lib/subscription";
import { captureEnhancedPng, exportEnhancedVideo } from "./lib/videoExporter";
import { VideoStage } from "./components/VideoStage";
import { ControlPanel } from "./components/ControlPanel";
import type { PanelTab } from "./components/ControlPanel";
import { PresetLibrary } from "./components/PresetLibrary";
import { SubscriptionModal } from "./components/SubscriptionModal";
import { OfflineBanner, PWAInstallButton } from "./components/PWAInstallButton";

const INITIAL_EXPORT: ExportProgress = {
  status: "idle",
  percent: 0,
  currentTime: 0,
  duration: 0,
  etaSeconds: 0,
  bytesWritten: 0,
  mimeType: "video/webm",
};

const LANGUAGE_KEY = "clearframe_lang_v1";
const PRO_ROLE_KEY = "clearframe_pro_role_v1";

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY);
      return saved === "en" ? "en" : "hi";
    } catch {
      return "hi";
    }
  });

  // Hold server-verified Pro/Owner session strictly in memory (never trust localStorage for access)
  const [proSession, setProSession] = useState<{ role: "owner" | "pro"; token: string } | null>(null);
  const proRole: "free" | "owner" | "pro" = proSession ? proSession.role : "free";
  const isPro = proSession !== null;

  const t = COPY[language];

  const [customPresets, setCustomPresets] = useState<Preset[]>(() => loadCustomPresets());
  const allPresets = useMemo(() => [...BUILTIN_PRESETS, ...customPresets], [customPresets]);

  const [settings, setSettings] = useState<EnhanceSettings>(INITIAL_BALANCED_SETTINGS);
  const [editConfig, setEditConfig] = useState<EditConfig>(DEFAULT_EDIT_CONFIG);
  const [activePresetId, setActivePresetId] = useState<string | null>("balanced-hd");
  const [targetResolution, setTargetResolution] = useState<TargetResolution>("1080p");
  const [fps, setFps] = useState<ExportFps>(30);
  const [quality, setQuality] = useState<ExportQuality>("high");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [panelTab, setPanelTab] = useState<PanelTab>("enhance");
  const [paywall, setPaywall] = useState<{ open: boolean; feature: string | null }>({
    open: false,
    feature: null,
  });
  const [snapshots, setSnapshots] = useState<{ A: GradeSnapshot | null; B: GradeSnapshot | null }>({
    A: null,
    B: null,
  });

  const [sourceUrl, setSourceUrl] = useState<string>(SAMPLE_SCENES[0].src);
  const [meta, setMeta] = useState<VideoMeta>({
    name: SAMPLE_SCENES[0].name,
    width: SAMPLE_SCENES[0].width,
    height: SAMPLE_SCENES[0].height,
    duration: SAMPLE_SCENES[0].duration,
    sizeBytes: 0,
    type: "image/jpeg",
    isSample: true,
    sampleId: SAMPLE_SCENES[0].id,
  });

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const [exportProgress, setExportProgress] = useState<ExportProgress>(INITIAL_EXPORT);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userBlobUrlRef = useRef<string | null>(null);
  const musicBlobUrlRef = useRef<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const captureFrameRef = useRef<(() => { dataUrl: string; width: number; height: number } | null) | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  musicBlobUrlRef.current = editConfig.audio.musicUrl;

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // Ignore storage error
    }
  }, [language]);

  useEffect(() => {
    try {
      localStorage.removeItem(PRO_ROLE_KEY);
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleUnlockSuccess = (role: "owner" | "pro", token: string) => {
    setProSession({ role, token });
  };

  const handleLockPro = () => {
    setProSession(null);
    setPanelTab("enhance");
  };

  useEffect(() => {
    return () => {
      if (userBlobUrlRef.current) URL.revokeObjectURL(userBlobUrlRef.current);
      if (musicBlobUrlRef.current) URL.revokeObjectURL(musicBlobUrlRef.current);
      if (exportProgress.outputUrl) URL.revokeObjectURL(exportProgress.outputUrl);
      exportAbortRef.current?.abort();
    };
  }, []);

  const handleLoadUserFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name)) {
        setAnalysisError(
          language === "hi"
            ? "Kripya valid video file chunein (MP4, WebM, MOV, ya M4V)."
            : "Please select a valid video file (MP4, WebM, MOV, or M4V)."
        );
        return;
      }

      if (userBlobUrlRef.current) {
        URL.revokeObjectURL(userBlobUrlRef.current);
        userBlobUrlRef.current = null;
      }
      if (exportProgress.outputUrl) {
        URL.revokeObjectURL(exportProgress.outputUrl);
      }

      const url = URL.createObjectURL(file);
      userBlobUrlRef.current = url;

      setExportProgress(INITIAL_EXPORT);
      setAnalysisResult(null);
      setAnalysisError(null);
      setEditConfig((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));

      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.src = url;
      probe.onloadedmetadata = () => {
        setSourceUrl(url);
        setMeta({
          name: file.name,
          width: probe.videoWidth || 1280,
          height: probe.videoHeight || 720,
          duration: Number.isFinite(probe.duration) ? probe.duration : 0,
          sizeBytes: file.size,
          type: file.type || "video/mp4",
          isSample: false,
        });
      };
      probe.onerror = () => {
        setAnalysisError(
          language === "hi"
            ? "Ye video format browser mein nahi khul saka. MP4 ya WebM try karein."
            : "This video format could not be decoded in your browser. Try MP4 or WebM."
        );
      };
    },
    [language, exportProgress.outputUrl]
  );

  const handleSelectSample = (sampleId: string) => {
    const sample = SAMPLE_SCENES.find((s) => s.id === sampleId);
    if (!sample) return;

    if (userBlobUrlRef.current) {
      URL.revokeObjectURL(userBlobUrlRef.current);
      userBlobUrlRef.current = null;
    }
    setExportProgress(INITIAL_EXPORT);
    setAnalysisResult(null);
    setAnalysisError(null);
    setEditConfig((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));
    setSourceUrl(sample.src);
    setMeta({
      name: language === "hi" ? sample.nameHi : sample.name,
      width: sample.width,
      height: sample.height,
      duration: sample.duration,
      sizeBytes: 0,
      type: "image/jpeg",
      isSample: true,
      sampleId: sample.id,
    });

    const preset = BUILTIN_PRESETS.find((p) => p.id === sample.recommendedPreset);
    if (preset) {
      setSettings(preset.settings);
      setActivePresetId(preset.id);
    }
  };

  const handleChangeSetting = (key: keyof EnhanceSettings, value: number) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setActivePresetId(null);
  };

  const handleChangeWheel = (wheel: "lift" | "gamma" | "gain", value: ColorWheelVector) => {
    setSettings((prev) => ({ ...prev, [wheel]: value }));
    setActivePresetId(null);
  };

  const handleEditConfigChange = (patch: Partial<EditConfig>) => {
    setEditConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyDirectorResult = (result: DirectorResult, applyCaption: boolean) => {
    setSettings({ ...DEFAULT_SETTINGS, ...result.settings });
    setEditConfig((prev) => ({
      ...prev,
      filterId: result.filterId,
      filterIntensity: result.filterIntensity,
      effectId: result.effectId,
      effectIntensity: result.effectIntensity,
      aspectRatio: result.aspectRatio,
      textOverlay: applyCaption && result.hookCaption
        ? {
            ...prev.textOverlay,
            enabled: true,
            content: result.hookCaption,
            style: result.textStyle,
            position: "center",
            animation: "slide-up",
          }
        : prev.textOverlay,
    }));
    setActivePresetId(null);
  };

  const handleSaveSnapshot = (slot: "A" | "B") => {
    setSnapshots((prev) => ({
      ...prev,
      [slot]: {
        label: slot,
        settings: {
          ...settings,
          lift: { ...settings.lift },
          gamma: { ...settings.gamma },
          gain: { ...settings.gain },
        },
        editConfig: {
          filterId: editConfig.filterId,
          filterIntensity: editConfig.filterIntensity,
          effectId: editConfig.effectId,
          effectIntensity: editConfig.effectIntensity,
        },
        savedAt: Date.now(),
      },
    }));
  };

  const handleLoadSnapshot = (slot: "A" | "B") => {
    const snap = snapshots[slot];
    if (!snap) return;
    setSettings({
      ...snap.settings,
      lift: { ...snap.settings.lift },
      gamma: { ...snap.settings.gamma },
      gain: { ...snap.settings.gain },
    });
    setEditConfig((prev) => ({ ...prev, ...snap.editConfig }));
    setActivePresetId(null);
  };

  const handleResetAll = () => {
    if (musicBlobUrlRef.current) {
      URL.revokeObjectURL(musicBlobUrlRef.current);
      musicBlobUrlRef.current = null;
    }
    setSettings(DEFAULT_SETTINGS);
    setEditConfig(DEFAULT_EDIT_CONFIG);
    setActivePresetId(null);
    setAnalysisResult(null);
  };

  const handleApplyUltraRescue = () => {
    setSettings({ ...ULTRA_RESCUE_SETTINGS });
    setEditConfig((prev) => ({ ...prev, rescueLevel: 2 }));
    setActivePresetId("ultra-rescue");
  };

  const handleSelectPreset = (preset: Preset) => {
    setSettings({ ...DEFAULT_SETTINGS, ...preset.settings });
    setActivePresetId(preset.id);
    const studioEl = document.getElementById("studio");
    if (studioEl && window.scrollY > 360) {
      studioEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSaveCustomPreset = (name: string) => {
    const newPreset: Preset = {
      id: `custom-${Date.now()}`,
      name,
      nameHi: name,
      description: `Custom settings (Sharp ${settings.sharpness}, Denoise ${settings.denoise}, Contrast ${settings.contrast})`,
      descriptionHi: `Custom preset (Sharp ${settings.sharpness}, Denoise ${settings.denoise}, Contrast ${settings.contrast})`,
      settings: { ...settings },
      isCustom: true,
    };
    const next = [newPreset, ...customPresets];
    setCustomPresets(next);
    saveCustomPresets(next);
    setActivePresetId(newPreset.id);
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    setCustomPresets(next);
    saveCustomPresets(next);
    if (activePresetId === id) setActivePresetId(null);
  };

  const handleAutoEnhance = async () => {
    const frame = captureFrameRef.current?.();
    if (!frame) {
      setAnalysisError(
        language === "hi"
          ? "Frame capture nahi ho paya. Video load hone ka intezaar karein."
          : "Could not capture the current frame yet. Wait for the video to finish loading."
      );
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch("/api/analyze-frame", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(proSession?.token ? { Authorization: `Bearer ${proSession.token}` } : {}),
        },
        body: JSON.stringify({
          imageBase64: frame.dataUrl,
          mimeType: "image/jpeg",
          width: frame.width,
          height: frame.height,
          language,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || "Analysis failed.");
      }

      const result = payload as AnalysisResult;
      setAnalysisResult(result);
      setSettings({ ...DEFAULT_SETTINGS, ...result.settings });
      setActivePresetId(null);
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : "Could not complete AI frame analysis right now."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStartExport = async () => {
    if (exportProgress.outputUrl) {
      URL.revokeObjectURL(exportProgress.outputUrl);
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;
    setPanelTab("export");

    await exportEnhancedVideo({
      sourceUrl,
      sourceName: meta.name,
      settings,
      editConfig,
      targetResolution,
      fps,
      quality,
      isSampleImage: meta.isSample,
      sampleDurationSec: 6,
      onProgress: (prog) => setExportProgress(prog),
      signal: controller.signal,
    });
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleSnapshot = (source: HTMLVideoElement | HTMLImageElement, w: number, h: number) => {
    captureEnhancedPng(source, w, h, settings, editConfig, targetResolution, meta.isSample, meta.name);
  };

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6] flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mp4,.mov,.webm,.m4v"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleLoadUserFile(file);
          e.target.value = "";
        }}
      />

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B0C0E]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            ClearFrame
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-400">
            <a href="#studio" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.navStudio}
            </a>
            <a href="#presets" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.navPresets}
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.navGuide}
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {meta.isSample ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.uploadVideo}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPanelTab("export");
                  document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {t.exportVideo}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="studio" className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 py-6">
        {/* Compact workspace toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white text-balance">
              {language === "hi"
                ? "Video Enhance & CapCut-Style Editor"
                : "Video Enhancer & Full Editing Studio"}
            </h1>
            {meta.isSample && (
              <div className="flex items-center gap-1 p-0.5 bg-[#121417] border border-white/[0.08] rounded-lg">
                {SAMPLE_SCENES.map((scene) => {
                  const active = meta.sampleId === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => handleSelectSample(scene.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active ? "bg-[#23272F] text-white" : "text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      {language === "hi" ? scene.nameHi : scene.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PWAInstallButton language={language} />

            <button
              type="button"
              onClick={() => setPaywall({ open: true, feature: null })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                isPro
                  ? "bg-emerald-500/12 hover:bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-[#1C2026] hover:bg-[#252B33] border-[#F5A623]/45 text-[#FCD34D]"
              }`}
            >
              {isPro ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {isPro ? (proRole === "owner" ? "Owner Active" : "Pro Active") : `Pro · ₹${SUBSCRIPTION_CONFIG.priceInr}`}
            </button>

            <div
              role="group"
              aria-label="Language switch"
              className="flex items-center gap-1 p-0.5 bg-[#121417] border border-white/[0.08] rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === "en" ? "bg-[#23272F] text-white" : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === "hi" ? "bg-[#23272F] text-white" : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                Hinglish
              </button>
            </div>
          </div>
        </div>

        {/* Balanced 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] gap-6 items-stretch">
          <VideoStage
            sourceUrl={sourceUrl}
            meta={meta}
            settings={settings}
            editConfig={editConfig}
            targetResolution={targetResolution}
            viewMode={viewMode}
            language={language}
            onViewModeChange={setViewMode}
            onEditConfigChange={handleEditConfigChange}
            onFileDrop={handleLoadUserFile}
            onOpenPicker={() => fileInputRef.current?.click()}
            onSnapshot={handleSnapshot}
            captureRef={captureFrameRef}
            previewCanvasRef={previewCanvasRef}
          />

          <ControlPanel
            activeTab={panelTab}
            onTabChange={setPanelTab}
            settings={settings}
            editConfig={editConfig}
            onChangeSetting={handleChangeSetting}
            onChangeWheel={handleChangeWheel}
            onEditConfigChange={handleEditConfigChange}
            onApplyDirectorResult={handleApplyDirectorResult}
            onResetAll={handleResetAll}
            onApplyUltraRescue={handleApplyUltraRescue}
            onSaveCustomPreset={handleSaveCustomPreset}
            targetResolution={targetResolution}
            onTargetResolutionChange={setTargetResolution}
            fps={fps}
            onFpsChange={setFps}
            quality={quality}
            onQualityChange={setQuality}
            meta={meta}
            language={language}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            analysisResult={analysisResult}
            onAutoEnhance={handleAutoEnhance}
            onDismissAnalysis={() => {
              setAnalysisError(null);
              setAnalysisResult(null);
            }}
            exportProgress={exportProgress}
            onStartExport={handleStartExport}
            onCancelExport={handleCancelExport}
            previewCanvasRef={previewCanvasRef}
            captureRef={captureFrameRef}
            snapshots={snapshots}
            onSaveSnapshot={handleSaveSnapshot}
            onLoadSnapshot={handleLoadSnapshot}
            isPro={isPro}
            authToken={proSession?.token ?? null}
            onOpenPaywall={(feature) => setPaywall({ open: true, feature })}
          />
        </div>

        <PresetLibrary
          presets={allPresets}
          activePresetId={activePresetId}
          language={language}
          onSelectPreset={handleSelectPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          isPro={isPro}
          onOpenPaywall={(feature) => setPaywall({ open: true, feature })}
        />

        <section id="how-it-works" className="py-12 border-t border-white/[0.08]">
          <div className="max-w-2xl mb-8">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white text-balance">
              {t.guideHeading}
            </h2>
            <p className="text-sm text-neutral-400 mt-1.5 leading-relaxed">{t.guideSub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {t.steps.map((step) => (
              <div key={step.title} className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">{step.title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Footer with Sumit Kumar owner attribution */}
      <footer className="border-t border-white/[0.08] py-6">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
          <span>
            © {new Date().getFullYear()} ClearFrame · Owner: <span className="text-white font-medium">Sumit Kumar</span>
          </span>
          <span className="text-neutral-500">
            {language === "hi"
              ? "Sabhi videos aapke browser mein privately process hoti hain."
              : "All video processing runs privately in your browser."}
          </span>
        </div>
      </footer>

      <SubscriptionModal
        open={paywall.open}
        featureName={paywall.feature}
        language={language}
        isPro={isPro}
        onUnlockSuccess={handleUnlockSuccess}
        onLockPro={handleLockPro}
        onClose={() => setPaywall({ open: false, feature: null })}
      />
      <OfflineBanner language={language} />
    </div>
  );
}
