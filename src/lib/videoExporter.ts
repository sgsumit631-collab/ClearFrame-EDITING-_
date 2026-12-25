import type {
  EditConfig,
  EnhanceSettings,
  ExportFps,
  ExportProgress,
  ExportQuality,
  TargetResolution,
} from "../types";
import {
  computeAspectOutputDimensions,
  drawLogoWatermark,
  drawTextOverlay,
  drawWatermarkOverlay,
} from "./editPresets";
import { estimateBitrateBps } from "./presets";
import { WebGLVideoEnhancer } from "./webglEnhancer";

function loadImageElement(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function connectWithEq(
  audioCtx: AudioContext,
  source: AudioNode,
  destination: AudioNode,
  preset: EditConfig["audio"]["eqPreset"]
): void {
  if (preset === "flat") {
    source.connect(destination);
    return;
  }
  if (preset === "voice") {
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 120;
    const peak = audioCtx.createBiquadFilter();
    peak.type = "peaking";
    peak.frequency.value = 2500;
    peak.Q.value = 1.2;
    peak.gain.value = 5.5;
    source.connect(hp);
    hp.connect(peak);
    peak.connect(destination);
    return;
  }
  if (preset === "bass") {
    const low = audioCtx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 140;
    low.gain.value = 7;
    source.connect(low);
    low.connect(destination);
    return;
  }
  const high = audioCtx.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = 4200;
  high.gain.value = 6;
  source.connect(high);
  high.connect(destination);
}

function applyMasterFades(
  gainParam: AudioParam,
  startTime: number,
  durationSec: number,
  fadeInSec: number,
  fadeOutSec: number
): void {
  const safeDur = Math.max(0.2, durationSec);
  const fIn = Math.max(0, Math.min(safeDur * 0.45, fadeInSec));
  const fOut = Math.max(0, Math.min(safeDur * 0.45, fadeOutSec));

  if (fIn > 0.02) {
    gainParam.setValueAtTime(0.001, startTime);
    gainParam.linearRampToValueAtTime(1, startTime + fIn);
  } else {
    gainParam.setValueAtTime(1, startTime);
  }

  if (fOut > 0.02) {
    const fadeStart = Math.max(startTime + fIn, startTime + safeDur - fOut);
    gainParam.setValueAtTime(1, fadeStart);
    gainParam.linearRampToValueAtTime(0.001, startTime + safeDur);
  }
}

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp9", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];

  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", ext: "webm" };
  }

  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: "video/webm", ext: "webm" };
}

export interface ExportJobParams {
  sourceUrl: string;
  sourceName: string;
  settings: EnhanceSettings;
  editConfig: EditConfig;
  targetResolution: TargetResolution;
  fps: ExportFps;
  quality: ExportQuality;
  isSampleImage?: boolean;
  sampleDurationSec?: number;
  onProgress: (progress: ExportProgress) => void;
  signal: AbortSignal;
}

export async function exportEnhancedVideo(params: ExportJobParams): Promise<void> {
  const {
    sourceUrl,
    sourceName,
    settings,
    editConfig,
    targetResolution,
    fps,
    quality,
    isSampleImage,
    sampleDurationSec = 6,
    onProgress,
    signal,
  } = params;

  const format = pickSupportedMimeType();
  const baseName = sourceName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "video";
  const outputName = `${baseName}-clearframe-${targetResolution}.${format.ext}`;

  onProgress({
    status: "preparing",
    percent: 0,
    currentTime: 0,
    duration: isSampleImage ? sampleDurationSec : 0,
    etaSeconds: 0,
    bytesWritten: 0,
    mimeType: format.mimeType,
  });

  const glCanvas = document.createElement("canvas");
  const outCanvas = document.createElement("canvas");
  const outCtx = outCanvas.getContext("2d");
  const enhancer = new WebGLVideoEnhancer(glCanvas);

  try {
    if (!outCtx) throw new Error("Unable to initialize export canvas.");

    if (isSampleImage) {
      await exportSampleImageAsVideo({
        sourceUrl,
        outputName,
        format,
        enhancer,
        glCanvas,
        outCanvas,
        outCtx,
        settings,
        editConfig,
        targetResolution,
        fps,
        quality,
        durationSec: sampleDurationSec,
        onProgress,
        signal,
      });
      return;
    }

    const video = document.createElement("video");
    video.src = sourceUrl;
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.preload = "auto";
    video.muted = false;

    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Could not load video for export."));
      };
      const cleanup = () => {
        video.removeEventListener("loadedmetadata", onLoaded);
        video.removeEventListener("error", onError);
      };
      video.addEventListener("loadedmetadata", onLoaded);
      video.addEventListener("error", onError);
    });

    if (signal.aborted) {
      onProgress({
        status: "cancelled",
        percent: 0,
        currentTime: 0,
        duration: video.duration,
        etaSeconds: 0,
        bytesWritten: 0,
        mimeType: format.mimeType,
      });
      return;
    }

    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 720;
    const rawDuration = Math.max(0.1, video.duration || 0);
    const trimStart = Math.max(0, Math.min(rawDuration - 0.1, editConfig.trimStart || 0));
    const trimEnd =
      editConfig.trimEnd > trimStart && editConfig.trimEnd <= rawDuration
        ? editConfig.trimEnd
        : rawDuration;
    const clipDuration = Math.max(0.2, trimEnd - trimStart);
    const speed = Math.max(0.25, Math.min(2.5, editConfig.speed || 1));

    const { width: outW, height: outH } = computeAspectOutputDimensions(
      srcW,
      srcH,
      editConfig.rotation,
      editConfig.aspectRatio,
      targetResolution
    );
    const bitrate = estimateBitrateBps(outW, outH, fps, quality);

    glCanvas.width = outW;
    glCanvas.height = outH;
    outCanvas.width = outW;
    outCanvas.height = outH;

    video.playbackRate = speed;
    video.currentTime = trimStart;

    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      video.addEventListener("seeked", onSeeked);
      setTimeout(resolve, 250);
    });

    const exportEditConfig: EditConfig = { ...editConfig, zebraWarning: false };
    const logoImg = exportEditConfig.logoWatermark.enabled
      ? await loadImageElement(exportEditConfig.logoWatermark.dataUrl)
      : null;

    const compositeFrame = (clipTime: number) => {
      enhancer.render(video, srcW, srcH, outW, outH, {
        settings,
        editConfig: exportEditConfig,
        viewMode: "enhanced",
        splitPos: 0.5,
        simulateLowQualitySource: false,
        timeSec: clipTime,
        clipDuration,
      });
      outCtx.clearRect(0, 0, outW, outH);
      outCtx.drawImage(glCanvas, 0, 0, outW, outH);
      drawTextOverlay(outCtx, outW, outH, exportEditConfig.textOverlay, clipTime, clipDuration);
      drawWatermarkOverlay(outCtx, outW, outH, exportEditConfig.watermark);
      drawLogoWatermark(outCtx, outW, outH, exportEditConfig.logoWatermark, logoImg);
    };

    compositeFrame(0);

    const stream = outCanvas.captureStream(fps);

    // Mix original video audio (volume + EQ) + optional background music + fade in/out via Web Audio API
    let audioCtx: AudioContext | null = null;
    let musicEl: HTMLAudioElement | null = null;
    let masterGain: GainNode | null = null;
    try {
      const audioCfg = exportEditConfig.audio;
      audioCtx = new AudioContext();
      const destNode = audioCtx.createMediaStreamDestination();
      masterGain = audioCtx.createGain();
      masterGain.connect(destNode);

      const vidGain = audioCtx.createGain();
      vidGain.gain.value = Math.max(0, Math.min(2, audioCfg.videoVolume / 100));
      const vidSource = audioCtx.createMediaElementSource(video);
      connectWithEq(audioCtx, vidSource, vidGain, audioCfg.eqPreset);
      vidGain.connect(masterGain);

      if (audioCfg.musicUrl) {
        musicEl = document.createElement("audio");
        musicEl.src = audioCfg.musicUrl;
        musicEl.crossOrigin = "anonymous";
        musicEl.loop = true;
        musicEl.preload = "auto";
        const musicGain = audioCtx.createGain();
        musicGain.gain.value = Math.max(0, Math.min(1.5, audioCfg.musicVolume / 100));
        const musicSource = audioCtx.createMediaElementSource(musicEl);
        musicSource.connect(musicGain);
        musicGain.connect(masterGain);
      }

      for (const track of destNode.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
    } catch {
      // Fallback to raw captureStream audio if Web Audio graph cannot be created
      try {
        const captureFn =
          (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }).captureStream ||
          (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;
        if (captureFn) {
          const videoStream = captureFn.call(video);
          for (const track of videoStream.getAudioTracks()) {
            stream.addTrack(track);
          }
        }
      } catch {
        // Proceed silently if video has no audio or browser blocks capture
      }
    }

    const recorder = new MediaRecorder(stream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: bitrate,
    });

    const chunks: BlobPart[] = [];
    let bytesWritten = 0;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
        bytesWritten += ev.data.size;
      }
    };

    const donePromise = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("Video encoding failed in browser."));
    });

    const startWall = performance.now();
    recorder.start(250);

    if (audioCtx && audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => {});
    }
    if (audioCtx && masterGain) {
      applyMasterFades(
        masterGain.gain,
        audioCtx.currentTime,
        clipDuration / speed,
        exportEditConfig.audio.fadeInSec,
        exportEditConfig.audio.fadeOutSec
      );
    }
    if (musicEl) {
      musicEl.currentTime = 0;
      await musicEl.play().catch(() => {});
    }

    try {
      await video.play();
    } catch {
      video.muted = true;
      await video.play();
    }

    let rafId = 0;
    await new Promise<void>((resolve) => {
      const onEnded = () => {
        cleanup();
        resolve();
      };
      const onAbort = () => {
        cleanup();
        video.pause();
        resolve();
      };
      const cleanup = () => {
        video.removeEventListener("ended", onEnded);
        signal.removeEventListener("abort", onAbort);
        cancelAnimationFrame(rafId);
      };

      const renderLoop = () => {
        if (signal.aborted) {
          video.pause();
          cleanup();
          resolve();
          return;
        }

        if (video.currentTime >= trimEnd) {
          video.pause();
          cleanup();
          resolve();
          return;
        }

        const clipTime = Math.max(0, video.currentTime - trimStart);
        if (video.readyState >= 2) {
          compositeFrame(clipTime);
        }

        const elapsedSec = (performance.now() - startWall) / 1000;
        const pct = Math.min(99, (clipTime / clipDuration) * 100);
        const remaining =
          clipTime > 0.2 ? ((clipDuration - clipTime) / speed) * (elapsedSec / Math.max(0.2, clipTime / speed)) : clipDuration / speed;

        onProgress({
          status: "encoding",
          percent: pct,
          currentTime: clipTime,
          duration: clipDuration,
          etaSeconds: Math.max(0, remaining),
          bytesWritten,
          mimeType: format.mimeType,
          outputWidth: outW,
          outputHeight: outH,
        });

        if (!video.ended && !video.paused) {
          rafId = requestAnimationFrame(renderLoop);
        } else {
          cleanup();
          resolve();
        }
      };

      video.addEventListener("ended", onEnded);
      signal.addEventListener("abort", onAbort);
      rafId = requestAnimationFrame(renderLoop);
    });

    if (recorder.state !== "inactive") {
      onProgress({
        status: "finalizing",
        percent: 99,
        currentTime: clipDuration,
        duration: clipDuration,
        etaSeconds: 0,
        bytesWritten,
        mimeType: format.mimeType,
        outputWidth: outW,
        outputHeight: outH,
      });
      recorder.stop();
    }

    await donePromise;
    stream.getTracks().forEach((t) => t.stop());
    if (musicEl) {
      musicEl.pause();
      musicEl.src = "";
    }
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }

    if (signal.aborted) {
      onProgress({
        status: "cancelled",
        percent: 0,
        currentTime: 0,
        duration: clipDuration,
        etaSeconds: 0,
        bytesWritten: 0,
        mimeType: format.mimeType,
      });
      return;
    }

    const blob = new Blob(chunks, { type: format.mimeType });
    onProgress({
      status: "done",
      percent: 100,
      currentTime: clipDuration,
      duration: clipDuration,
      etaSeconds: 0,
      bytesWritten: blob.size,
      mimeType: format.mimeType,
      outputUrl: URL.createObjectURL(blob),
      outputName,
      outputWidth: outW,
      outputHeight: outH,
    });
  } catch (err) {
    onProgress({
      status: "error",
      percent: 0,
      currentTime: 0,
      duration: 0,
      etaSeconds: 0,
      bytesWritten: 0,
      mimeType: format.mimeType,
      errorMessage: err instanceof Error ? err.message : "Export failed unexpectedly.",
    });
  } finally {
    enhancer.dispose();
  }
}

async function exportSampleImageAsVideo(args: {
  sourceUrl: string;
  outputName: string;
  format: { mimeType: string; ext: string };
  enhancer: WebGLVideoEnhancer;
  glCanvas: HTMLCanvasElement;
  outCanvas: HTMLCanvasElement;
  outCtx: CanvasRenderingContext2D;
  settings: EnhanceSettings;
  editConfig: EditConfig;
  targetResolution: TargetResolution;
  fps: ExportFps;
  quality: ExportQuality;
  durationSec: number;
  onProgress: (progress: ExportProgress) => void;
  signal: AbortSignal;
}) {
  const {
    sourceUrl,
    outputName,
    format,
    enhancer,
    glCanvas,
    outCanvas,
    outCtx,
    settings,
    editConfig,
    targetResolution,
    fps,
    quality,
    durationSec,
    onProgress,
    signal,
  } = args;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = sourceUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load sample scene."));
  });

  const srcW = img.naturalWidth || 1280;
  const srcH = img.naturalHeight || 720;
  const { width: outW, height: outH } = computeAspectOutputDimensions(
    srcW,
    srcH,
    editConfig.rotation,
    editConfig.aspectRatio,
    targetResolution
  );
  const bitrate = estimateBitrateBps(outW, outH, fps, quality);
  glCanvas.width = outW;
  glCanvas.height = outH;
  outCanvas.width = outW;
  outCanvas.height = outH;

  const exportEditConfig: EditConfig = { ...editConfig, zebraWarning: false };
  const logoImg = exportEditConfig.logoWatermark.enabled
    ? await loadImageElement(exportEditConfig.logoWatermark.dataUrl)
    : null;

  const renderFrame = (t: number) => {
    enhancer.render(img, srcW, srcH, outW, outH, {
      settings,
      editConfig: exportEditConfig,
      viewMode: "enhanced",
      splitPos: 0.5,
      simulateLowQualitySource: true,
      timeSec: t,
      clipDuration: durationSec,
      zoom: 1.0 + (t / durationSec) * 0.03,
    });
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.drawImage(glCanvas, 0, 0, outW, outH);
    drawTextOverlay(outCtx, outW, outH, exportEditConfig.textOverlay, t, durationSec);
    drawWatermarkOverlay(outCtx, outW, outH, exportEditConfig.watermark);
    drawLogoWatermark(outCtx, outW, outH, exportEditConfig.logoWatermark, logoImg);
  };

  renderFrame(0);

  const stream = outCanvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let musicEl: HTMLAudioElement | null = null;
  if (exportEditConfig.audio.musicUrl) {
    try {
      audioCtx = new AudioContext();
      const destNode = audioCtx.createMediaStreamDestination();
      const masterGain = audioCtx.createGain();
      masterGain.connect(destNode);
      musicEl = document.createElement("audio");
      musicEl.src = exportEditConfig.audio.musicUrl;
      musicEl.crossOrigin = "anonymous";
      musicEl.loop = true;
      const musicGain = audioCtx.createGain();
      musicGain.gain.value = Math.max(0, Math.min(1.5, exportEditConfig.audio.musicVolume / 100));
      const musicSrc = audioCtx.createMediaElementSource(musicEl);
      musicSrc.connect(musicGain);
      musicGain.connect(masterGain);
      for (const track of destNode.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
      if (audioCtx.state === "suspended") await audioCtx.resume().catch(() => {});
      applyMasterFades(
        masterGain.gain,
        audioCtx.currentTime,
        durationSec,
        exportEditConfig.audio.fadeInSec,
        exportEditConfig.audio.fadeOutSec
      );
      await musicEl.play().catch(() => {});
    } catch {
      // Proceed silently if browser blocks audio context
    }
  }

  const recorder = new MediaRecorder(stream, {
    mimeType: format.mimeType,
    videoBitsPerSecond: bitrate,
  });

  const chunks: BlobPart[] = [];
  let bytesWritten = 0;
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
      bytesWritten += ev.data.size;
    }
  };

  const donePromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const startWall = performance.now();

  await new Promise<void>((resolve) => {
    let rafId = 0;
    const step = () => {
      if (signal.aborted) {
        cancelAnimationFrame(rafId);
        resolve();
        return;
      }
      const elapsed = (performance.now() - startWall) / 1000;
      const t = Math.min(durationSec, elapsed);
      renderFrame(t);

      onProgress({
        status: "encoding",
        percent: Math.min(99, (t / durationSec) * 100),
        currentTime: t,
        duration: durationSec,
        etaSeconds: Math.max(0, durationSec - t),
        bytesWritten,
        mimeType: format.mimeType,
        outputWidth: outW,
        outputHeight: outH,
      });

      if (elapsed >= durationSec) {
        cancelAnimationFrame(rafId);
        resolve();
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  });

  if (recorder.state !== "inactive") recorder.stop();
  await donePromise;
  stream.getTracks().forEach((t) => t.stop());
  if (musicEl) {
    musicEl.pause();
    musicEl.src = "";
  }
  if (audioCtx) {
    await audioCtx.close().catch(() => {});
  }

  if (signal.aborted) {
    onProgress({
      status: "cancelled",
      percent: 0,
      currentTime: 0,
      duration: durationSec,
      etaSeconds: 0,
      bytesWritten: 0,
      mimeType: format.mimeType,
    });
    return;
  }

  const blob = new Blob(chunks, { type: format.mimeType });
  onProgress({
    status: "done",
    percent: 100,
    currentTime: durationSec,
    duration: durationSec,
    etaSeconds: 0,
    bytesWritten: blob.size,
    mimeType: format.mimeType,
    outputUrl: URL.createObjectURL(blob),
    outputName,
    outputWidth: outW,
    outputHeight: outH,
  });
}

export function captureEnhancedPng(
  source: HTMLVideoElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number,
  settings: EnhanceSettings,
  editConfig: EditConfig,
  targetResolution: TargetResolution,
  simulateLowQ: boolean,
  fileNameBase: string
): void {
  const glCanvas = document.createElement("canvas");
  const outCanvas = document.createElement("canvas");
  const outCtx = outCanvas.getContext("2d");
  const enhancer = new WebGLVideoEnhancer(glCanvas);
  const { width: outW, height: outH } = computeAspectOutputDimensions(
    srcWidth,
    srcHeight,
    editConfig.rotation,
    editConfig.aspectRatio,
    targetResolution
  );
  glCanvas.width = outW;
  glCanvas.height = outH;
  outCanvas.width = outW;
  outCanvas.height = outH;

  const exportEditConfig: EditConfig = { ...editConfig, zebraWarning: false };

  enhancer.render(source, srcWidth, srcHeight, outW, outH, {
    settings,
    editConfig: exportEditConfig,
    viewMode: "enhanced",
    splitPos: 0.5,
    simulateLowQualitySource: simulateLowQ,
    timeSec: 1.5,
    clipDuration: 12,
  });

  const finishPng = (logoImg: HTMLImageElement | null) => {
    if (outCtx) {
      outCtx.drawImage(glCanvas, 0, 0, outW, outH);
      drawTextOverlay(outCtx, outW, outH, exportEditConfig.textOverlay, 1.5, 12);
      drawWatermarkOverlay(outCtx, outW, outH, exportEditConfig.watermark);
      drawLogoWatermark(outCtx, outW, outH, exportEditConfig.logoWatermark, logoImg);
    }

    outCanvas.toBlob((blob) => {
      enhancer.dispose();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileNameBase.replace(/\.[^.]+$/, "")}-${targetResolution}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "image/png");
  };

  if (exportEditConfig.logoWatermark.enabled && exportEditConfig.logoWatermark.dataUrl) {
    loadImageElement(exportEditConfig.logoWatermark.dataUrl).then(finishPng);
  } else {
    finishPng(null);
  }
}
