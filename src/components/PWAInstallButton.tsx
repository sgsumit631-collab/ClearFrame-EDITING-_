import { useEffect, useState } from "react";
import { Download, MoreVertical, PlusSquare, Share, Smartphone, WifiOff, X } from "lucide-react";
import type { Language } from "../types";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  language: Language;
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171A1F] hover:bg-[#1F242B] border border-white/15 text-neutral-200 hover:text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
      >
        {isInstallable ? <Download className="w-3.5 h-3.5 text-[#F5A623]" /> : <Smartphone className="w-3.5 h-3.5 text-[#F5A623]" />}
        <span>{language === "hi" ? "Install App" : "Install App"}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#121417] border border-white/15 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-white">
                  {language === "hi"
                    ? isIOS
                      ? "iPhone / iPad mein Install Karein"
                      : "Android / iOS mein Install Karein"
                    : isIOS
                      ? "Install on iPhone / iPad"
                      : "Install ClearFrame App"}
                </h3>
                <p className="text-xs text-neutral-400">
                  {language === "hi"
                    ? "App bina App Store / Play Store ke home screen par install ho jayega."
                    : "Add ClearFrame to your home screen for a full-screen native app experience."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="text-neutral-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-neutral-200">
              <div className="p-3 rounded-lg bg-[#171A1F] border border-white/[0.08] space-y-2">
                <p className="font-semibold text-[#F5A623]">iPhone / iPad (Safari)</p>
                <ol className="space-y-1.5 text-neutral-300 leading-relaxed">
                  <li className="flex items-center gap-2">
                    <Share className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>
                      {language === "hi" ? "Neeche Share icon par tap karein." : "Tap the Share button in Safari."}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <PlusSquare className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>
                      {language === "hi" ? "Scroll karke Add to Home Screen dabayein." : "Select Add to Home Screen and tap Add."}
                    </span>
                  </li>
                </ol>
              </div>

              <div className="p-3 rounded-lg bg-[#171A1F] border border-white/[0.08] space-y-2">
                <p className="font-semibold text-[#F5A623]">Android (Chrome)</p>
                <ol className="space-y-1.5 text-neutral-300 leading-relaxed">
                  <li className="flex items-center gap-2">
                    <MoreVertical className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>
                      {language === "hi" ? "Upar 3 dots menu par tap karein." : "Tap the three-dot menu in Chrome."}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Download className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>
                      {language === "hi" ? "Install app ya Add to Home screen chunein." : "Tap Install app or Add to Home screen."}
                    </span>
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] font-semibold text-xs transition-colors"
            >
              {language === "hi" ? "Samajh aa gaya" : "Got it"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner({ language }: { language: Language }) {
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#171A1F] border border-[#F5A623]/40 text-xs font-medium text-[#FCD34D] shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {language === "hi"
          ? "Offline Mode — editing aur export bina internet chalega."
          : "Offline Mode — local editing and export stay available."}
      </span>
    </div>
  );
}
