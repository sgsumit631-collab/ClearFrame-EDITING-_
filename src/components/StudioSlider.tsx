import type { CSSProperties } from "react";

interface StudioSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  unit?: string;
  onChange: (value: number) => void;
}

export function StudioSlider({
  id,
  label,
  value,
  min,
  max,
  defaultValue = 0,
  unit = "",
  onChange,
}: StudioSliderProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const formatted = value > 0 && min < 0 ? `+${value}${unit}` : `${value}${unit}`;
  const isModified = value !== defaultValue;

  const style = {
    "--slider-pct": `${pct}%`,
  } as CSSProperties;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          onDoubleClick={() => onChange(defaultValue)}
          title="Double-click to reset"
          className="text-[13px] font-medium text-neutral-200 cursor-pointer select-none truncate"
        >
          {label}
        </label>
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          title="Reset slider"
          className={`font-mono-tabular text-xs transition-colors shrink-0 ${
            isModified
              ? "text-[#F5A623] hover:text-[#FCD34D]"
              : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          {formatted}
        </button>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        style={style}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider block w-full"
      />
    </div>
  );
}
