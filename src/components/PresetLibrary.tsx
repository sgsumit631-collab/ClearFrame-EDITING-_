import { Lock, Trash2 } from "lucide-react";
import type { Language, Preset } from "../types";
import { COPY } from "../lib/i18n";
import { FREE_PRESET_IDS, SUBSCRIPTION_CONFIG } from "../lib/subscription";

interface PresetLibraryProps {
  presets: Preset[];
  activePresetId: string | null;
  language: Language;
  onSelectPreset: (preset: Preset) => void;
  onDeleteCustomPreset: (id: string) => void;
  isPro: boolean;
  onOpenPaywall: (featureName: string) => void;
}

export function PresetLibrary({
  presets,
  activePresetId,
  language,
  onSelectPreset,
  onDeleteCustomPreset,
  isPro,
  onOpenPaywall,
}: PresetLibraryProps) {
  const t = COPY[language];

  return (
    <section id="presets" className="pt-12 pb-10 border-t border-white/[0.08]">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-white">
            {t.presetsTitle}
          </h2>
          <p className="text-sm text-neutral-400 mt-1">
            {isPro
              ? language === "hi"
                ? "Sabhi Pro presets unlocked hain."
                : "All Pro presets unlocked."
              : language === "hi"
                ? `2 presets free hain — baaki sab ₹${SUBSCRIPTION_CONFIG.priceInr} Pro plan par milenge.`
                : `2 presets included free — unlock all presets with the ₹${SUBSCRIPTION_CONFIG.priceInr} Pro plan.`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {presets.map((preset) => {
          const isLocked = !isPro && !preset.isCustom && !FREE_PRESET_IDS.has(preset.id);
          const active = activePresetId === preset.id && !isLocked;

          return (
            <div
              key={preset.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (isLocked) {
                  onOpenPaywall(language === "hi" ? preset.nameHi : preset.name);
                  return;
                }
                onSelectPreset(preset);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isLocked) {
                    onOpenPaywall(language === "hi" ? preset.nameHi : preset.name);
                    return;
                  }
                  onSelectPreset(preset);
                }
              }}
              className={`group text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? "bg-[#171A1F] border-[#F5A623]/70"
                  : isLocked
                    ? "bg-[#101215] border-white/[0.06] hover:border-[#F5A623]/35"
                    : "bg-[#121417] border-white/[0.08] hover:border-white/20"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={`font-display text-base font-semibold ${
                    active ? "text-[#F5A623]" : isLocked ? "text-neutral-300" : "text-white"
                  }`}
                >
                  {language === "hi" ? preset.nameHi : preset.name}
                </h3>
                {isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#F5A623]/80 shrink-0 mt-1" />
                ) : preset.isCustom ? (
                  <button
                    type="button"
                    aria-label={t.deletePreset}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomPreset(preset.id);
                    }}
                    className="text-neutral-500 hover:text-red-400 transition-colors p-0.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              <p className="text-xs text-neutral-400 leading-relaxed mt-1.5 min-h-[2.5rem]">
                {language === "hi" ? preset.descriptionHi : preset.description}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-white/[0.06] text-[11px] font-mono-tabular text-neutral-400">
                <span>Sharp {preset.settings.sharpness}</span>
                <span aria-hidden="true">·</span>
                <span>Denoise {preset.settings.denoise}</span>
                <span aria-hidden="true">·</span>
                <span>{isLocked ? `Pro · ₹${SUBSCRIPTION_CONFIG.priceInr}` : `HDR ${preset.settings.shadows}`}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
