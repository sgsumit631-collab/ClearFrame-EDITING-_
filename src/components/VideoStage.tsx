import { useEffect, useRef, useState } from "react";
import type { DragEvent, PointerEvent as ReactPointerEvent } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Pause,
  Play,
  Repeat,
  Scissors,
  SplitSquareHorizontal,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
} from "lucide-react";
import type {
  EditConfig,
  EnhanceSettings,
  Language,
  TargetResolution,
  VideoMeta,
  ViewMode,
} from "../types";
import { COPY, formatTimecode } from "../lib/i18n";
import { WebGLVideoEnhancer } from "../lib/webglEnhancer";
import {
  computeAspectOutputDimensions,
  drawLogoWatermark,
  drawTextOverlay,
  drawWatermarkOverlay,
  EFFECT_CATALOG,
  FILTER_CATALOG,
} from "../lib/editPresets";

interface VideoStageProps {
  sourceUrl: string;
  meta: VideoMeta;
  settings: EnhanceSettings;
  editConfig: EditConfig;
  targetResolution: TargetResolution;
  viewMode: ViewMode;
  language: Language;
  onViewModeChange: (mode: ViewMode) => void;
  onEditConfigChange: (patch: Partial<EditConfig>) => void;
  onFileDrop: (file: File) => void;
  onOpenPicker: () => void;
  onSnapshot: (source: HTMLVideoElement | HTMLImageElement, w: number, h: number) => void;
  captureRef: React.MutableRefObject<(() => { dataUrl: string; width: number; height: number } | null) | null>;
  previewCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export function VideoStage({
  sourceUrl,
  meta,
  settings,
  editConfig,
  targetResolution,
  viewMode,
  language,
  onViewModeChange,
  onEditConfigChange,
  onFileDrop,
  onOpenPicker,
  onSnapshot,
  captureRef,
  previewCanvasRef,
}: VideoStageProps) {
  const t = COPY[language];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const enhancerRef = useRef<WebGLVideoEnhancer | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const sampleImgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isLooping, setIsLooping] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(meta.duration || 12);
  const [splitPos, setSplitPos] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [sampleReady, setSampleReady] = useState(false);
  const [showTrimControls, setShowTrimControls] = useState(false);

  const sampleTimeRef = useRef(0);
  const settingsRef = useRef(settings);
  const editConfigRef = useRef(editConfig);
  const viewModeRef = useRef(viewMode);
  const splitPosRef = useRef(splitPos);
  const zoomRef = useRef(zoom);
  const isPlayingRef = useRef(isPlaying);
  const metaRef = useRef(meta);
  const durationRef = useRef(duration);

  settingsRef.current = settings;
  editConfigRef.current = editConfig;
  viewModeRef.current = viewMode;
  splitPosRef.current = splitPos;
  zoomRef.current = zoom;
  isPlayingRef.current = isPlaying;
  metaRef.current = meta;
  durationRef.current = duration;

  // Frame grabber for AI Auto-Enhance
  useEffect(() => {
    captureRef.current = () => {
      const targetCanvas = document.createElement("canvas");
      const maxDim = 960;
      const srcW = metaRef.current.width || 1280;
      const srcH = metaRef.current.height || 720;
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      targetCanvas.width = Math.max(64, Math.round(srcW * scale));
      targetCanvas.height = Math.max(64, Math.round(srcH * scale));
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return null;

      if (metaRef.current.isSample) {
        const img = sampleImgRef.current;
        if (!img || !img.complete) return null;
        ctx.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);
        return { dataUrl: targetCanvas.toDataURL("image/jpeg", 0.82), width: srcW, height: srcH };
      }

      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return null;
      ctx.drawImage(vid, 0, 0, targetCanvas.width, targetCanvas.height);
      return { dataUrl: targetCanvas.toDataURL("image/jpeg", 0.82), width: vid.videoWidth, height: vid.videoHeight };
    };
    return () => {
      captureRef.current = null;
    };
  }, [captureRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    previewCanvasRef.current = canvas;
    if (!canvas) return;
    enhancerRef.current = new WebGLVideoEnhancer(canvas);
    return () => {
      previewCanvasRef.current = null;
      enhancerRef.current?.dispose();
      enhancerRef.current = null;
    };
  }, [previewCanvasRef]);

  useEffect(() => {
    if (!meta.isSample) {
      setSampleReady(false);
      return;
    }
    setSampleReady(false);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = sourceUrl;
    img.onload = () => {
      sampleImgRef.current = img;
      setSampleReady(true);
      setDuration(meta.duration || 12);
      sampleTimeRef.current = 0;
      setCurrentTime(0);
    };
  }, [sourceUrl, meta.isSample, meta.duration]);

  useEffect(() => {
    if (meta.isSample) return;
    const vid = videoRef.current;
    if (!vid) return;
    setCurrentTime(0);
    setDuration(meta.duration || 0);
    setZoom(1);
    vid.muted = isMuted;
    vid.loop = isLooping;
    vid.playbackRate = editConfig.speed || 1;
    vid
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [sourceUrl, meta.isSample, meta.duration]);

  // Preload custom logo watermark image
  useEffect(() => {
    const dataUrl = editConfig.logoWatermark.dataUrl;
    if (!dataUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      logoImgRef.current = img;
    };
  }, [editConfig.logoWatermark.dataUrl]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = isMuted || editConfig.audio.videoVolume === 0;
    vid.volume = Math.max(0, Math.min(1, editConfig.audio.videoVolume / 100));
    vid.loop = isLooping;
    vid.playbackRate = editConfig.speed || 1;
  }, [isMuted, isLooping, editConfig.speed, editConfig.audio.videoVolume]);

  // Sync background music audio preview
  useEffect(() => {
    const audio = musicAudioRef.current;
    if (!audio) return;
    if (!editConfig.audio.musicUrl) {
      audio.pause();
      return;
    }
    audio.loop = isLooping;
    audio.muted = isMuted || editConfig.audio.musicVolume === 0;
    audio.volume = Math.max(0, Math.min(1, editConfig.audio.musicVolume / 100));
    if (isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [editConfig.audio.musicUrl, editConfig.audio.musicVolume, isMuted, isLooping, isPlaying]);

  // Real-time 60fps WebGL rendering + Text Overlay compositor loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const enhancer = enhancerRef.current;
      const stage = stageRef.current;
      const overlay = overlayCanvasRef.current;

      if (enhancer && stage) {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const curMeta = metaRef.current;
        const curEdit = editConfigRef.current;
        const rawDur = Math.max(0.5, durationRef.current || curMeta.duration || 12);
        const trimStart = Math.max(0, Math.min(rawDur - 0.1, curEdit.trimStart || 0));
        const trimEnd = curEdit.trimEnd > trimStart && curEdit.trimEnd <= rawDur ? curEdit.trimEnd : rawDur;
        const clipDur = Math.max(0.3, trimEnd - trimStart);

        const outDims = computeAspectOutputDimensions(
          curMeta.width || 1280,
          curMeta.height || 720,
          curEdit.rotation,
          curEdit.aspectRatio,
          "720p"
        );
        const aspect = outDims.width / Math.max(1, outDims.height);
        const mode = viewModeRef.current;
        const displayAspect = mode === "side-by-side" ? aspect * 2 : aspect;

        const maxW = Math.max(240, rect.width - 16);
        const maxH = Math.max(240, rect.height - 16);
        let drawW = maxW;
        let drawH = drawW / displayAspect;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * displayAspect;
        }
        const targetW = Math.max(160, Math.round(drawW * dpr));
        const targetH = Math.max(120, Math.round(drawH * dpr));

        let clipTime = 0;

        if (curMeta.isSample) {
          const img = sampleImgRef.current;
          if (img && img.complete && img.naturalWidth > 0) {
            if (isPlayingRef.current) {
              const nextT = sampleTimeRef.current + dt * (curEdit.speed || 1);
              sampleTimeRef.current = nextT >= trimEnd ? trimStart : Math.max(trimStart, nextT);
              if (Math.floor(sampleTimeRef.current * 10) !== Math.floor((sampleTimeRef.current - dt) * 10)) {
                setCurrentTime(sampleTimeRef.current);
              }
            }
            clipTime = Math.max(0, sampleTimeRef.current - trimStart);
            const kenBurns = 1.0 + Math.sin(sampleTimeRef.current * 0.45) * 0.015 + 0.015;

            enhancer.render(img, img.naturalWidth, img.naturalHeight, targetW, targetH, {
              settings: settingsRef.current,
              editConfig: curEdit,
              viewMode: mode,
              splitPos: splitPosRef.current,
              simulateLowQualitySource: true,
              timeSec: clipTime,
              clipDuration: clipDur,
              zoom: zoomRef.current * kenBurns,
            });
          }
        } else {
          const vid = videoRef.current;
          if (vid && vid.readyState >= 2) {
            if (vid.currentTime < trimStart || vid.currentTime >= trimEnd) {
              if (!vid.paused) {
                vid.currentTime = trimStart;
              }
            }
            clipTime = Math.max(0, vid.currentTime - trimStart);
            enhancer.render(vid, vid.videoWidth || 1280, vid.videoHeight || 720, targetW, targetH, {
              settings: settingsRef.current,
              editConfig: curEdit,
              viewMode: mode,
              splitPos: splitPosRef.current,
              simulateLowQualitySource: false,
              timeSec: clipTime,
              clipDuration: clipDur,
              zoom: zoomRef.current,
            });
          }
        }

        // Draw crisp live Text Overlay matched to canvas display area
        if (overlay) {
          if (overlay.width !== targetW || overlay.height !== targetH) {
            overlay.width = targetW;
            overlay.height = targetH;
          }
          const octx = overlay.getContext("2d");
          if (octx) {
            octx.clearRect(0, 0, targetW, targetH);
            const hasOverlay =
              curEdit.textOverlay.enabled ||
              curEdit.watermark.enabled ||
              (curEdit.logoWatermark.enabled && !!logoImgRef.current);
            if (hasOverlay && mode !== "original") {
              if (mode === "side-by-side") {
                octx.save();
                octx.translate(targetW / 2, 0);
                drawTextOverlay(octx, targetW / 2, targetH, curEdit.textOverlay, clipTime, clipDur);
                drawWatermarkOverlay(octx, targetW / 2, targetH, curEdit.watermark);
                drawLogoWatermark(octx, targetW / 2, targetH, curEdit.logoWatermark, logoImgRef.current);
                octx.restore();
              } else if (mode === "split") {
                octx.save();
                octx.beginPath();
                octx.rect(targetW * splitPosRef.current, 0, targetW * (1 - splitPosRef.current), targetH);
                octx.clip();
                drawTextOverlay(octx, targetW, targetH, curEdit.textOverlay, clipTime, clipDur);
                drawWatermarkOverlay(octx, targetW, targetH, curEdit.watermark);
                drawLogoWatermark(octx, targetW, targetH, curEdit.logoWatermark, logoImgRef.current);
                octx.restore();
              } else {
                drawTextOverlay(octx, targetW, targetH, curEdit.textOverlay, clipTime, clipDur);
                drawWatermarkOverlay(octx, targetW, targetH, curEdit.watermark);
                drawLogoWatermark(octx, targetW, targetH, curEdit.logoWatermark, logoImgRef.current);
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [sampleReady]);

  const togglePlay = () => {
    if (meta.isSample) {
      setIsPlaying((p) => !p);
      return;
    }
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const seekTo = (time: number) => {
    const safe = Math.max(0, Math.min(duration || 0, time));
    const audio = musicAudioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = safe % audio.duration;
    }
    if (meta.isSample) {
      sampleTimeRef.current = safe;
      setCurrentTime(safe);
      return;
    }
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = safe;
    setCurrentTime(safe);
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (viewMode !== "split") return;
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
    setSplitPos(Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width)));
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit || viewMode !== "split") return;
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width) return;
    setSplitPos(Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width)));
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isDraggingSplit) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDraggingSplit(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("video/")) {
      onFileDrop(file);
    }
  };

  const cycleZoom = () => {
    setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1));
  };

  const triggerSnapshot = () => {
    if (meta.isSample) {
      const img = sampleImgRef.current;
      if (img && img.complete) onSnapshot(img, img.naturalWidth, img.naturalHeight);
      return;
    }
    const vid = videoRef.current;
    if (vid && vid.readyState >= 2) onSnapshot(vid, vid.videoWidth, vid.videoHeight);
  };

  const outDims = computeAspectOutputDimensions(
    meta.width,
    meta.height,
    editConfig.rotation,
    editConfig.aspectRatio,
    targetResolution
  );

  const effectiveTrimEnd = editConfig.trimEnd > editConfig.trimStart && editConfig.trimEnd <= duration ? editConfig.trimEnd : duration;
  const activeFilterName =
    editConfig.filterId !== "none"
      ? FILTER_CATALOG.find((f) => f.id === editConfig.filterId)?.name
      : null;
  const activeEffectName =
    editConfig.effectId !== "none"
      ? EFFECT_CATALOG.find((e) => e.id === editConfig.effectId)?.name
      : null;

  return (
    <div
      className="flex flex-col h-full min-h-[480px]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Stage top bar: view mode & quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-1 p-1 bg-[#121417] rounded-lg border border-white/[0.08]">
          {(
            [
              { id: "split", label: t.viewSplit, icon: SplitSquareHorizontal },
              { id: "side-by-side", label: t.viewSide, icon: Columns2 },
              { id: "enhanced", label: t.viewEnhanced, icon: null },
              { id: "original", label: t.viewOriginal, icon: null },
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id;
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onViewModeChange(mode.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active ? "bg-[#23272F] text-white" : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {mode.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <button
            type="button"
            onClick={() => setShowTrimControls((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showTrimControls || editConfig.trimStart > 0 || (editConfig.trimEnd > 0 && editConfig.trimEnd < duration)
                ? "bg-[#F5A623]/12 border-[#F5A623]/50 text-[#FCD34D]"
                : "bg-[#121417] border-white/[0.08] text-neutral-300 hover:text-white hover:border-white/20"
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            {t.trimLabel}
          </button>
          <button
            type="button"
            onClick={cycleZoom}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#121417] border border-white/[0.08] text-neutral-300 hover:text-white hover:border-white/20 transition-colors whitespace-nowrap shrink-0 font-mono-tabular"
            title="Toggle magnification"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            {zoom === 1 ? t.fit : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={triggerSnapshot}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#121417] border border-white/[0.08] text-neutral-300 hover:text-white hover:border-white/20 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            {t.saveFrame}
          </button>
        </div>
      </div>

      {/* Main GPU canvas stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className={`relative flex-1 flex items-center justify-center my-4 p-2 bg-[#070809] rounded-xl border border-white/[0.08] overflow-hidden select-none min-h-[360px] lg:min-h-[500px] ${
          viewMode === "split" ? "cursor-ew-resize" : "cursor-default"
        }`}
      >
        {editConfig.audio.musicUrl && (
          <audio ref={musicAudioRef} src={editConfig.audio.musicUrl} loop preload="auto" className="hidden" />
        )}
        {!meta.isSample && (
          <video
            ref={videoRef}
            src={sourceUrl}
            playsInline
            crossOrigin="anonymous"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || 0);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="hidden"
          />
        )}

        <div className="relative flex items-center justify-center max-w-full max-h-full">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[60vh] w-auto h-auto block object-contain rounded"
          />
          <canvas
            ref={overlayCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none block rounded"
          />

          {/* Split handle directly over canvas frame */}
          {viewMode === "split" && (
            <div
              style={{ left: `${splitPos * 100}%` }}
              className="absolute inset-y-0 w-px bg-[#F5A623] pointer-events-none"
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0B0C0E]/90 border border-[#F5A623] flex items-center justify-center shadow-lg">
                <div className="flex items-center gap-0.5 text-[#F5A623]">
                  <ChevronLeft className="w-3 h-3 -mr-0.5" />
                  <ChevronRight className="w-3 h-3 -ml-0.5" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quiet corner labels */}
        {(viewMode === "split" || viewMode === "side-by-side" || viewMode === "original") && (
          <div className="absolute top-3 left-3 px-2 py-1 rounded bg-black/65 backdrop-blur-sm text-[11px] font-medium text-neutral-200 pointer-events-none">
            {t.originalLabel}
            {meta.isSample && <span className="text-neutral-400"> · 360p demo</span>}
          </div>
        )}
        {(viewMode === "split" || viewMode === "side-by-side" || viewMode === "enhanced") && (
          <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/65 backdrop-blur-sm text-[11px] font-medium text-[#F5A623] pointer-events-none font-mono-tabular">
            {t.enhancedLabel} · {outDims.height}p
          </div>
        )}

        {/* Drag & drop overlay */}
        {isDraggingFile && (
          <div className="absolute inset-0 bg-[#0B0C0E]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[#F5A623] rounded-xl z-20">
            <Upload className="w-8 h-8 text-[#F5A623]" />
            <p className="font-display text-lg font-semibold text-white">{t.dropTitle}</p>
            <p className="text-xs text-neutral-400">{t.dropSubtitle}</p>
          </div>
        )}
      </div>

      {/* Expandable Trim In/Out bar */}
      {showTrimControls && (
        <div className="mb-3 p-3 rounded-lg bg-[#121417] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-300 font-medium">{t.trimStart}</span>
              <span className="font-mono-tabular text-[#F5A623]">{formatTimecode(editConfig.trimStart)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, effectiveTrimEnd - 0.5)}
              step={0.1}
              value={editConfig.trimStart}
              style={{
                "--slider-pct": `${duration ? (editConfig.trimStart / duration) * 100 : 0}%`,
              } as React.CSSProperties}
              onChange={(e) => {
                const next = Number(e.target.value);
                onEditConfigChange({ trimStart: next });
                seekTo(next);
              }}
              className="studio-slider"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-300 font-medium">{t.trimEnd}</span>
              <span className="font-mono-tabular text-[#F5A623]">{formatTimecode(effectiveTrimEnd)}</span>
            </div>
            <input
              type="range"
              min={Math.min(duration, editConfig.trimStart + 0.5)}
              max={Math.max(0.5, duration)}
              step={0.1}
              value={effectiveTrimEnd}
              style={{
                "--slider-pct": `${duration ? (effectiveTrimEnd / duration) * 100 : 100}%`,
              } as React.CSSProperties}
              onChange={(e) => onEditConfigChange({ trimEnd: Number(e.target.value) })}
              className="studio-slider"
            />
          </div>
        </div>
      )}

      {/* Playback timeline, quick speed, & unboxed metadata */}
      <div className="flex flex-col gap-3 pt-2 border-t border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="w-9 h-9 rounded-lg bg-[#171A1F] border border-white/[0.1] hover:border-[#F5A623]/60 text-white flex items-center justify-center transition-colors shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => seekTo(currentTime - 1)}
            aria-label="Back 1 second"
            className="w-8 h-8 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <span className="font-mono-tabular text-xs text-neutral-300 w-12 text-right shrink-0">
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              aria-label="Timeline scrubber"
              min={0}
              max={Math.max(0.1, duration || 1)}
              step={0.05}
              value={Math.min(currentTime, duration || 1)}
              style={{
                "--slider-pct": `${duration ? (currentTime / duration) * 100 : 0}%`,
              } as React.CSSProperties}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="studio-slider flex-1"
            />
            <span className="font-mono-tabular text-xs text-neutral-500 w-12 shrink-0">
              {formatTimecode(duration)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => seekTo(currentTime + 1)}
            aria-label="Forward 1 second"
            className="w-8 h-8 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Quick speed selector */}
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-[#121417] border border-white/[0.08] rounded-md shrink-0">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onEditConfigChange({ speed: spd })}
                className={`px-1.5 py-1 text-[11px] font-mono-tabular rounded transition-colors ${
                  editConfig.speed === spd
                    ? "bg-[#23272F] text-[#F5A623]"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          {(!meta.isSample || editConfig.audio.musicUrl) && (
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="w-8 h-8 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.05] flex items-center justify-center transition-colors shrink-0"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsLooping((l) => !l)}
            aria-label="Loop playback"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
              isLooping ? "text-[#F5A623] bg-[#F5A623]/10" : "text-neutral-400 hover:text-white hover:bg-white/[0.05]"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Clean unboxed metadata summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
          <div className="flex flex-wrap items-center gap-2 min-w-0 font-mono-tabular">
            <span className="truncate max-w-[180px] sm:max-w-[240px] text-neutral-200 font-sans">
              {meta.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {meta.width}×{meta.height} → <span className="text-[#F5A623]">{outDims.width}×{outDims.height}</span>
            </span>
            {(activeFilterName || activeEffectName || editConfig.aspectRatio !== "original") && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-neutral-300 font-sans">
                  {[
                    activeFilterName,
                    activeEffectName,
                    editConfig.aspectRatio !== "original" ? editConfig.aspectRatio : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenPicker}
            className="text-[#F5A623] hover:text-[#FCD34D] font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {meta.isSample ? t.demoCta : t.replaceVideo}
          </button>
        </div>
      </div>
    </div>
  );
}
