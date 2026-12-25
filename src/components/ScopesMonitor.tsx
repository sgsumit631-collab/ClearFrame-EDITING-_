import { useEffect, useRef, useState } from "react";

interface ScopesMonitorProps {
  sourceCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  active: boolean;
}

export function ScopesMonitor({ sourceCanvasRef, active }: ScopesMonitorProps) {
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stats, setStats] = useState({ shadowPct: 0, highlightPct: 0, avgLum: 0 });

  useEffect(() => {
    if (!active) return;

    if (!sampleCanvasRef.current) {
      const c = document.createElement("canvas");
      c.width = 96;
      c.height = 54;
      sampleCanvasRef.current = c;
    }

    let timer = 0;
    const renderScope = () => {
      const src = sourceCanvasRef.current;
      const scope = scopeCanvasRef.current;
      const sampler = sampleCanvasRef.current;

      if (src && scope && sampler && src.width > 0 && src.height > 0) {
        const sctx = sampler.getContext("2d", { willReadFrequently: true });
        const octx = scope.getContext("2d");

        if (sctx && octx) {
          try {
            sctx.drawImage(src, 0, 0, sampler.width, sampler.height);
            const img = sctx.getImageData(0, 0, sampler.width, sampler.height).data;

            const bins = 64;
            const rBins = new Uint32Array(bins);
            const gBins = new Uint32Array(bins);
            const bBins = new Uint32Array(bins);

            let crushed = 0;
            let clipped = 0;
            let lumSum = 0;
            const totalPx = sampler.width * sampler.height;

            for (let i = 0; i < img.length; i += 4) {
              const r = img[i];
              const g = img[i + 1];
              const b = img[i + 2];
              rBins[(r * bins) >> 8]++;
              gBins[(g * bins) >> 8]++;
              bBins[(b * bins) >> 8]++;
              const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              lumSum += l;
              if (l < 12) crushed++;
              if (l > 243) clipped++;
            }

            let maxVal = 1;
            for (let i = 0; i < bins; i++) {
              if (rBins[i] > maxVal) maxVal = rBins[i];
              if (gBins[i] > maxVal) maxVal = gBins[i];
              if (bBins[i] > maxVal) maxVal = bBins[i];
            }

            const w = scope.width;
            const h = scope.height;
            octx.clearRect(0, 0, w, h);
            octx.fillStyle = "#08090B";
            octx.fillRect(0, 0, w, h);

            // Subtle IRE grid lines
            octx.strokeStyle = "rgba(255,255,255,0.06)";
            octx.lineWidth = 1;
            for (let gLine = 1; gLine <= 3; gLine++) {
              const y = (h / 4) * gLine;
              octx.beginPath();
              octx.moveTo(0, y);
              octx.lineTo(w, y);
              octx.stroke();
            }

            octx.globalCompositeOperation = "screen";

            const drawCurve = (arr: Uint32Array, stroke: string, fill: string) => {
              octx.beginPath();
              octx.moveTo(0, h);
              for (let i = 0; i < bins; i++) {
                const x = (i / (bins - 1)) * w;
                const y = h - Math.min(1, arr[i] / (maxVal * 0.92)) * (h - 6);
                octx.lineTo(x, y);
              }
              octx.lineTo(w, h);
              octx.closePath();
              octx.fillStyle = fill;
              octx.fill();
              octx.strokeStyle = stroke;
              octx.lineWidth = 1.25;
              octx.stroke();
            };

            drawCurve(rBins, "rgba(248,113,113,0.9)", "rgba(248,113,113,0.18)");
            drawCurve(gBins, "rgba(74,222,128,0.9)", "rgba(74,222,128,0.18)");
            drawCurve(bBins, "rgba(96,165,250,0.9)", "rgba(96,165,250,0.18)");
            octx.globalCompositeOperation = "source-over";

            setStats({
              shadowPct: Math.round((crushed / totalPx) * 100),
              highlightPct: Math.round((clipped / totalPx) * 100),
              avgLum: Math.round((lumSum / totalPx / 255) * 100),
            });
          } catch {
            // Skip frame if canvas is tainted or context busy
          }
        }
      }
      timer = window.setTimeout(renderScope, 180);
    };

    renderScope();
    return () => window.clearTimeout(timer);
  }, [sourceCanvasRef, active]);

  return (
    <div className="space-y-2">
      <canvas
        ref={scopeCanvasRef}
        width={280}
        height={84}
        className="w-full h-[84px] rounded-lg border border-white/[0.08] block bg-[#08090B]"
      />
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-neutral-400">
        <span>Shadows {stats.shadowPct}%</span>
        <span>Avg Lum {stats.avgLum}%</span>
        <span className={stats.highlightPct > 3 ? "text-red-400" : ""}>
          Clipped {stats.highlightPct}%
        </span>
      </div>
    </div>
  );
}
