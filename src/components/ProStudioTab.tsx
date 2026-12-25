import { useRef, useState } from "react";
import { AlertCircle, Aperture, ImagePlus, Layers, Loader2, Music, Sparkles, Trash2, X } from "lucide-react";
import type {
  AudioEqPreset,
  ChromaBgMode,
  ColorWheelVector,
  DirectorResult,
  EditConfig,
  EnhanceSettings,
  GradeSnapshot,
  Language,
} from "../types";
import { ColorWheel } from "./ColorWheel";
import { ScopesMonitor } from "./ScopesMonitor";
import { StudioSlider } from "./StudioSlider";

interface ProStudioTabProps {
  settings: EnhanceSettings;
  editConfig: EditConfig;
  language: Language;
  previewCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  captureRef: React.MutableRefObject<(() => { dataUrl: string; width: number; height: number } | null) | null>;
  onChangeWheel: (wheel: "lift" | "gamma" | "gain", value: ColorWheelVector) => void;
  onEditConfigChange: (patch: Partial<EditConfig>) => void;
  onApplyDirectorResult: (result: DirectorResult, applyCaption: boolean) => void;
  snapshots: { A: GradeSnapshot | null; B: GradeSnapshot | null };
  onSaveSnapshot: (slot: "A" | "B") => void;
  onLoadSnapshot: (slot: "A" | "B") => void;
  authToken: string | null;
}

const MOOD_SUGGESTIONS_HI = [
  "KGF dark golden cinema",
  "90s Bollywood rain night",
  "iPhone 16 bright daylight",
  "Cyberpunk Tokyo neon",
];

const MOOD_SUGGESTIONS_EN = [
  "Blade Runner teal night",
  "90s Kodak golden film",
  "Crisp daylight vlog",
  "Dark thriller high contrast",
];

export function ProStudioTab({
  settings,
  editConfig,
  language,
  previewCanvasRef,
  captureRef,
  onChangeWheel,
  onEditConfigChange,
  onApplyDirectorResult,
  snapshots,
  onSaveSnapshot,
  onLoadSnapshot,
  authToken,
}: ProStudioTabProps) {
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DirectorResult | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const moods = language === "hi" ? MOOD_SUGGESTIONS_HI : MOOD_SUGGESTIONS_EN;

  const runDirector = async (customPrompt?: string) => {
    const text = (customPrompt ?? prompt).trim();
    if (!text) return;
    if (customPrompt) setPrompt(customPrompt);

    setIsLoading(true);
    setError(null);

    try {
      const frame = captureRef.current?.();
      const res = await fetch("/api/ai-director", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          prompt: text,
          language,
          imageBase64: frame?.dataUrl || "",
          mimeType: "image/jpeg",
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || "AI Look Director failed.");

      const director = payload as DirectorResult;
      setLastResult(director);
      onApplyDirectorResult(director, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate look.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateWatermark = (patch: Partial<EditConfig["watermark"]>) => {
    onEditConfigChange({ watermark: { ...editConfig.watermark, ...patch } });
  };

  const updateAudio = (patch: Partial<EditConfig["audio"]>) => {
    onEditConfigChange({ audio: { ...editConfig.audio, ...patch } });
  };

  const updateChroma = (patch: Partial<EditConfig["chromaKey"]>) => {
    onEditConfigChange({ chromaKey: { ...editConfig.chromaKey, ...patch } });
  };

  const updateTiltShift = (patch: Partial<EditConfig["tiltShift"]>) => {
    onEditConfigChange({ tiltShift: { ...editConfig.tiltShift, ...patch } });
  };

  const updateLogo = (patch: Partial<EditConfig["logoWatermark"]>) => {
    onEditConfigChange({ logoWatermark: { ...editConfig.logoWatermark, ...patch } });
  };

  const ALLOWED_LOGO_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
  const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25MB
  const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5MB

  const handleMusicUpload = (file: File) => {
    setUploadNotice(null);
    if (!file.type.startsWith("audio/") && !/\.(mp3|wav|m4a|ogg)$/i.test(file.name)) {
      setUploadNotice(
        language === "hi"
          ? "Sirf valid audio file (MP3, WAV, M4A, OGG) chunein."
          : "Please upload a valid audio file (MP3, WAV, M4A, or OGG)."
      );
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setUploadNotice(
        language === "hi"
          ? "Audio file 25MB se chhoti honi chahiye."
          : "Audio file must be smaller than 25MB."
      );
      return;
    }
    if (editConfig.audio.musicUrl) {
      URL.revokeObjectURL(editConfig.audio.musicUrl);
    }
    const url = URL.createObjectURL(file);
    updateAudio({ musicUrl: url, musicName: file.name });
  };

  const handleClearMusic = () => {
    if (editConfig.audio.musicUrl) {
      URL.revokeObjectURL(editConfig.audio.musicUrl);
    }
    updateAudio({ musicUrl: null, musicName: "" });
  };

  const handleLogoUpload = (file: File) => {
    setUploadNotice(null);
    if (!ALLOWED_LOGO_MIMES.has(file.type)) {
      setUploadNotice(
        language === "hi"
          ? "Security ke liye sirf PNG, JPG ya WebP logo upload karein (SVG band hai)."
          : "For security, only PNG, JPG, or WebP logo images are allowed."
      );
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setUploadNotice(
        language === "hi"
          ? "Logo image 5MB se chhoti honi chahiye."
          : "Logo image must be smaller than 5MB."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(reader.result)) {
        updateLogo({ dataUrl: reader.result, fileName: file.name, enabled: true });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      {uploadNotice && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200">
          <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
          <span className="flex-1 min-w-0">{uploadNotice}</span>
          <button type="button" onClick={() => setUploadNotice(null)} className="text-red-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* 1. AI Prompt-to-Color-Grade Director */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-neutral-300 tracking-wide">
            {language === "hi" ? "AI Look Director (Prompt se Grade)" : "AI Look Director"}
          </h3>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") runDirector();
            }}
            placeholder={
              language === "hi"
                ? "Jaise: KGF dark gold, 90s film..."
                : "Describe a look: Kodak gold, dark thriller..."
            }
            className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-[#171A1F] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5A623]"
          />
          <button
            type="button"
            disabled={isLoading || !prompt.trim()}
            onClick={() => runDirector()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] disabled:opacity-50 text-[#0B0C0E] font-semibold text-xs shrink-0 transition-colors"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {language === "hi" ? "Apply" : "Create"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {moods.map((m) => (
            <button
              key={m}
              type="button"
              disabled={isLoading}
              onClick={() => runDirector(m)}
              className="px-2 py-1 text-[11px] rounded-md bg-[#171A1F] border border-white/[0.08] text-neutral-300 hover:text-white hover:border-white/25 transition-colors"
            >
              {m}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200">
            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            <span className="flex-1 min-w-0">{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-red-300 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {lastResult && (
          <div className="p-3 rounded-lg bg-[#171A1F] border border-[#F5A623]/25 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F5A623]">{lastResult.title}</span>
              <button type="button" onClick={() => setLastResult(null)} className="text-neutral-500 hover:text-neutral-300">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-neutral-300 leading-relaxed">{lastResult.explanation}</p>
            {lastResult.hookCaption && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                <span className="text-neutral-200 truncate font-medium">“{lastResult.hookCaption}”</span>
                <button
                  type="button"
                  onClick={() => onApplyDirectorResult(lastResult, true)}
                  className="text-[#F5A623] hover:text-[#FCD34D] font-semibold shrink-0"
                >
                  {language === "hi" ? "Video par lagao" : "Add Hook"}
                </button>
              </div>
            )}
            {lastResult.hashtags.length > 0 && (
              <p className="text-[11px] text-neutral-400 font-mono-tabular break-words">
                {lastResult.hashtags.join(" ")}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. 3-Way Cinema Color Wheels (Lift / Gamma / Gain) */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-neutral-300 tracking-wide">
            {language === "hi" ? "3-Way Color Wheels (Cinema)" : "3-Way Color Wheels"}
          </h3>
          <span className="text-[10px] text-neutral-500">
            {language === "hi" ? "Double-click reset" : "Dbl-click reset"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 py-1">
          <ColorWheel label="Lift" value={settings.lift} onChange={(v) => onChangeWheel("lift", v)} />
          <ColorWheel label="Gamma" value={settings.gamma} onChange={(v) => onChangeWheel("gamma", v)} />
          <ColorWheel label="Gain" value={settings.gain} onChange={(v) => onChangeWheel("gain", v)} />
        </div>
      </div>

      {/* 3. Live Broadcast Scopes & Zebra Clipping Warning */}
      <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-neutral-300 tracking-wide">
            {language === "hi" ? "Live RGB Scope" : "Live RGB Histogram"}
          </h3>
          <button
            type="button"
            onClick={() => onEditConfigChange({ zebraWarning: !editConfig.zebraWarning })}
            className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              editConfig.zebraWarning
                ? "bg-red-500/15 border-red-500/50 text-red-300"
                : "bg-[#171A1F] border-white/[0.08] text-neutral-400 hover:text-white"
            }`}
          >
            {language === "hi" ? "Zebra Overexpose" : "Zebra Clipping"}
          </button>
        </div>

        <ScopesMonitor sourceCanvasRef={previewCanvasRef} active={true} />
      </div>

      {/* 4. A / B Grade Snapshot Comparison */}
      <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
        <h3 className="text-xs font-semibold text-neutral-300 tracking-wide">
          {language === "hi" ? "A / B Look Compare" : "Grade Snapshots (A / B)"}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {(["A", "B"] as const).map((slot) => {
            const snap = snapshots[slot];
            return (
              <div key={slot} className="p-2 rounded-lg bg-[#171A1F] border border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-semibold text-white">Look {slot}</span>
                  <span className="text-[10px] text-neutral-500">{snap ? "Saved" : "Empty"}</span>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onSaveSnapshot(slot)}
                    className="flex-1 py-1 rounded bg-[#23272F] hover:bg-[#2E3440] text-[11px] font-medium text-neutral-200 transition-colors"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    disabled={!snap}
                    onClick={() => onLoadSnapshot(slot)}
                    className="flex-1 py-1 rounded bg-[#F5A623]/15 hover:bg-[#F5A623]/25 disabled:opacity-35 text-[11px] font-medium text-[#F5A623] transition-colors"
                  >
                    Load
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Custom Studio Corner Watermark */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-xs font-semibold text-neutral-300">
            {language === "hi" ? "Apna Watermark Lagayein" : "Studio Watermark"}
          </span>
          <input
            type="checkbox"
            checked={editConfig.watermark.enabled}
            onChange={(e) => updateWatermark({ enabled: e.target.checked })}
            className="w-4 h-4 accent-[#F5A623]"
          />
        </label>

        {editConfig.watermark.enabled && (
          <div className="space-y-3">
            <input
              type="text"
              value={editConfig.watermark.text}
              onChange={(e) => updateWatermark({ text: e.target.value })}
              placeholder="Watermark text..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#171A1F] border border-white/15 text-white focus:outline-none focus:border-[#F5A623]"
            />
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "top-left", label: "Top Left" },
                  { id: "top-right", label: "Top Right" },
                  { id: "bottom-left", label: "Bottom Left" },
                  { id: "bottom-right", label: "Bottom Right" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateWatermark({ corner: c.id })}
                  className={`py-1.5 px-2 rounded text-[11px] font-medium border transition-colors ${
                    editConfig.watermark.corner === c.id
                      ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                      : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <StudioSlider
              id="sl-wm-op"
              label={language === "hi" ? "Watermark Opacity" : "Opacity"}
              value={editConfig.watermark.opacity}
              min={15}
              max={100}
              defaultValue={75}
              unit="%"
              onChange={(v) => updateWatermark({ opacity: v })}
            />
          </div>
        )}
      </div>
      {/* 6. Audio Studio & Background Music Mixer */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <input
          ref={musicInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleMusicUpload(file);
            e.target.value = "";
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300 tracking-wide">
            <Music className="w-3.5 h-3.5 text-[#F5A623]" />
            {language === "hi" ? "Audio Studio & Music Mixer" : "Audio Studio & Music"}
          </h3>
          {editConfig.audio.musicUrl && (
            <button
              type="button"
              onClick={handleClearMusic}
              className="inline-flex items-center gap-1 text-[11px] text-red-300 hover:text-red-200"
            >
              <Trash2 className="w-3 h-3" />
              {language === "hi" ? "Hatayein" : "Remove"}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => musicInputRef.current?.click()}
          className="w-full py-2 px-3 rounded-lg bg-[#171A1F] hover:bg-[#1F242B] border border-white/15 text-xs font-medium text-neutral-200 transition-colors truncate text-left flex items-center justify-between gap-2"
        >
          <span className="truncate">
            {editConfig.audio.musicName ||
              (language === "hi" ? "Background Music chunein (MP3/WAV)..." : "Add background music (MP3/WAV)...")}
          </span>
          <span className="text-[11px] text-[#F5A623] shrink-0">
            {editConfig.audio.musicUrl ? (language === "hi" ? "Change" : "Replace") : (language === "hi" ? "Upload" : "Browse")}
          </span>
        </button>

        <StudioSlider
          id="sl-vid-vol"
          label={language === "hi" ? "Video Audio Volume" : "Original Audio"}
          value={editConfig.audio.videoVolume}
          min={0}
          max={200}
          defaultValue={100}
          unit="%"
          onChange={(v) => updateAudio({ videoVolume: v })}
        />

        {editConfig.audio.musicUrl && (
          <StudioSlider
            id="sl-mus-vol"
            label={language === "hi" ? "Music Volume" : "Music Volume"}
            value={editConfig.audio.musicVolume}
            min={0}
            max={150}
            defaultValue={65}
            unit="%"
            onChange={(v) => updateAudio({ musicVolume: v })}
          />
        )}

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-neutral-400">
            {language === "hi" ? "Audio EQ Preset" : "EQ Preset"}
          </span>
          <div className="grid grid-cols-4 gap-1 p-0.5 bg-[#0E1013] rounded-lg border border-white/[0.08]">
            {(
              [
                { id: "flat", label: "Flat" },
                { id: "voice", label: "Voice" },
                { id: "bass", label: "Bass" },
                { id: "crisp", label: "Crisp" },
              ] as { id: AudioEqPreset; label: string }[]
            ).map((eq) => (
              <button
                key={eq.id}
                type="button"
                onClick={() => updateAudio({ eqPreset: eq.id })}
                className={`py-1.5 rounded text-[11px] font-medium transition-colors ${
                  editConfig.audio.eqPreset === eq.id
                    ? "bg-[#23272F] text-[#F5A623]"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {eq.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StudioSlider
            id="sl-fade-in"
            label="Fade In"
            value={Math.round(editConfig.audio.fadeInSec * 10)}
            min={0}
            max={30}
            defaultValue={0}
            unit=" (0.1s)"
            onChange={(v) => updateAudio({ fadeInSec: v / 10 })}
          />
          <StudioSlider
            id="sl-fade-out"
            label="Fade Out"
            value={Math.round(editConfig.audio.fadeOutSec * 10)}
            min={0}
            max={30}
            defaultValue={0}
            unit=" (0.1s)"
            onChange={(v) => updateAudio({ fadeOutSec: v / 10 })}
          />
        </div>
      </div>

      {/* 7. Real-Time Chroma Key / Green Screen Remover */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
            <Layers className="w-3.5 h-3.5 text-[#F5A623]" />
            {language === "hi" ? "Green Screen (Chroma Key)" : "Chroma Key / Green Screen"}
          </span>
          <input
            type="checkbox"
            checked={editConfig.chromaKey.enabled}
            onChange={(e) => updateChroma({ enabled: e.target.checked })}
            className="w-4 h-4 accent-[#F5A623]"
          />
        </label>

        {editConfig.chromaKey.enabled && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-400">
                {language === "hi" ? "Screen Color" : "Key Color"}
              </span>
              <div className="flex items-center gap-1.5">
                {["#00b140", "#16a34a", "#0047bb"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Key color ${hex}`}
                    onClick={() => updateChroma({ keyColor: hex })}
                    className={`w-6 h-6 rounded border-2 ${
                      editConfig.chromaKey.keyColor.toLowerCase() === hex ? "border-[#F5A623]" : "border-white/20"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom chroma key color"
                  value={editConfig.chromaKey.keyColor}
                  onChange={(e) => updateChroma({ keyColor: e.target.value })}
                  className="w-7 h-6 rounded bg-transparent border border-white/20 cursor-pointer"
                />
              </div>
            </div>

            <StudioSlider
              id="sl-ck-sim"
              label={language === "hi" ? "Key Sensitivity" : "Similarity"}
              value={editConfig.chromaKey.similarity}
              min={10}
              max={80}
              defaultValue={34}
              unit="%"
              onChange={(v) => updateChroma({ similarity: v })}
            />
            <StudioSlider
              id="sl-ck-smt"
              label={language === "hi" ? "Edge Smoothness" : "Smoothness"}
              value={editConfig.chromaKey.smoothness}
              min={5}
              max={60}
              defaultValue={18}
              unit="%"
              onChange={(v) => updateChroma({ smoothness: v })}
            />

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "dark-studio", label: "Dark Studio" },
                  { id: "sunset", label: "Sunset" },
                  { id: "clean-white", label: "Clean White" },
                  { id: "neon-blue", label: "Neon Blue" },
                ] as { id: ChromaBgMode; label: string }[]
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => updateChroma({ background: bg.id })}
                  className={`py-1.5 px-2 rounded text-[11px] font-medium border transition-colors ${
                    editConfig.chromaKey.background === bg.id
                      ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                      : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 8. DSLR Bokeh / Radial Tilt-Shift Blur */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300 tracking-wide">
          <Aperture className="w-3.5 h-3.5 text-[#F5A623]" />
          {language === "hi" ? "DSLR Bokeh Background Blur" : "DSLR Bokeh / Tilt-Shift"}
        </h3>
        <StudioSlider
          id="sl-bokeh-str"
          label={language === "hi" ? "Blur Strength" : "Blur Strength"}
          value={editConfig.tiltShift.strength}
          min={0}
          max={100}
          defaultValue={0}
          unit="%"
          onChange={(v) => updateTiltShift({ strength: v })}
        />
        {editConfig.tiltShift.strength > 0 && (
          <StudioSlider
            id="sl-bokeh-rad"
            label={language === "hi" ? "Focus Area Size" : "Focus Radius"}
            value={editConfig.tiltShift.focusRadius}
            min={20}
            max={85}
            defaultValue={48}
            unit="%"
            onChange={(v) => updateTiltShift({ focusRadius: v })}
          />
        )}
      </div>

      {/* 9. Custom Logo Image Watermark */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleLogoUpload(file);
            e.target.value = "";
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
            <ImagePlus className="w-3.5 h-3.5 text-[#F5A623]" />
            {language === "hi" ? "Custom Logo Watermark" : "Logo Image Watermark"}
          </span>
          <input
            type="checkbox"
            checked={editConfig.logoWatermark.enabled}
            onChange={(e) => updateLogo({ enabled: e.target.checked })}
            className="w-4 h-4 accent-[#F5A623]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            className="flex-1 min-w-0 py-2 px-3 rounded-lg bg-[#171A1F] hover:bg-[#1F242B] border border-white/15 text-xs font-medium text-neutral-200 transition-colors truncate text-left flex items-center justify-between gap-2"
          >
            <span className="truncate">
              {editConfig.logoWatermark.fileName ||
                (language === "hi" ? "Logo image upload (PNG/JPG)..." : "Upload logo (PNG/JPG/WebP)...")}
            </span>
            <span className="text-[11px] text-[#F5A623] shrink-0">
              {editConfig.logoWatermark.dataUrl ? "Change" : "Upload"}
            </span>
          </button>
          {editConfig.logoWatermark.dataUrl && (
            <button
              type="button"
              onClick={() => updateLogo({ dataUrl: null, fileName: "", enabled: false })}
              aria-label="Remove logo"
              className="p-2 rounded-lg bg-[#171A1F] border border-white/[0.08] text-red-300 hover:text-red-200 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {editConfig.logoWatermark.enabled && editConfig.logoWatermark.dataUrl && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "top-left", label: "Top Left" },
                  { id: "top-right", label: "Top Right" },
                  { id: "bottom-left", label: "Bottom Left" },
                  { id: "bottom-right", label: "Bottom Right" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateLogo({ corner: c.id })}
                  className={`py-1.5 px-2 rounded text-[11px] font-medium border transition-colors ${
                    editConfig.logoWatermark.corner === c.id
                      ? "bg-[#F5A623]/12 border-[#F5A623]/60 text-[#FCD34D]"
                      : "bg-[#171A1F] border-white/[0.08] text-neutral-300 hover:border-white/20"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <StudioSlider
              id="sl-logo-scale"
              label={language === "hi" ? "Logo Size" : "Logo Size"}
              value={editConfig.logoWatermark.scale}
              min={6}
              max={30}
              defaultValue={14}
              unit="%"
              onChange={(v) => updateLogo({ scale: v })}
            />
            <StudioSlider
              id="sl-logo-op"
              label={language === "hi" ? "Logo Opacity" : "Logo Opacity"}
              value={editConfig.logoWatermark.opacity}
              min={15}
              max={100}
              defaultValue={85}
              unit="%"
              onChange={(v) => updateLogo({ opacity: v })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
