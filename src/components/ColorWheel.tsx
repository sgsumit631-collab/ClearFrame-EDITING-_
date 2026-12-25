import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { ColorWheelVector } from "../types";

interface ColorWheelProps {
  label: string;
  value: ColorWheelVector;
  onChange: (value: ColorWheelVector) => void;
}

export function ColorWheel({ label, value, onChange }: ColorWheelProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = rect.width / 2;

    let dx = (e.clientX - cx) / radius;
    let dy = -(e.clientY - cy) / radius; // invert Y so up = positive

    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    onChange({
      x: Math.round(dx * 50) / 100, // clamp softly to -0.5..0.5
      y: Math.round(dy * 50) / 100,
    });
  };

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateFromPointer(e);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromPointer(e);
  };

  const handleUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      draggingRef.current = false;
    }
  };

  const isNeutral = Math.abs(value.x) < 0.01 && Math.abs(value.y) < 0.01;
  const dotLeft = 50 + (value.x / 0.5) * 44;
  const dotTop = 50 - (value.y / 0.5) * 44;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        ref={padRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} color wheel`}
        aria-valuetext={`x ${value.x.toFixed(2)}, y ${value.y.toFixed(2)}`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onDoubleClick={() => onChange({ x: 0, y: 0 })}
        title="Drag to grade · Double-click to reset"
        className="relative w-20 h-20 rounded-full border border-white/15 cursor-crosshair select-none touch-none shadow-inner"
        style={{
          background:
            "radial-gradient(circle at center, rgba(28,32,38,0.92) 0%, rgba(28,32,38,0.45) 42%, transparent 72%), conic-gradient(from 90deg, #ff7a45, #ffd166, #52b788, #38bdf8, #818cf8, #e879f9, #ff7a45)",
        }}
      >
        {/* Crosshair guides */}
        <div className="absolute inset-x-3 top-1/2 h-px bg-white/15 pointer-events-none" />
        <div className="absolute inset-y-3 left-1/2 w-px bg-white/15 pointer-events-none" />

        {/* Control puck */}
        <div
          className={`absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow pointer-events-none transition-colors ${
            isNeutral ? "bg-white/75 border-[#0B0C0E]" : "bg-[#F5A623] border-[#0B0C0E]"
          }`}
          style={{ left: `${dotLeft}%`, top: `${dotTop}%` }}
        />
      </div>

      <button
        type="button"
        onClick={() => onChange({ x: 0, y: 0 })}
        className={`text-[11px] font-medium transition-colors ${
          isNeutral ? "text-neutral-400 hover:text-white" : "text-[#F5A623] hover:text-[#FCD34D]"
        }`}
      >
        {label}
      </button>
    </div>
  );
}
