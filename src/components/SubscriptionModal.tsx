import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Unlock,
  X,
} from "lucide-react";
import type { Language } from "../types";
import {
  getUpiPaymentLink,
  getWhatsappLink,
  SUBSCRIPTION_CONFIG,
} from "../lib/subscription";

interface SubscriptionModalProps {
  open: boolean;
  featureName?: string | null;
  language: Language;
  isPro: boolean;
  onUnlockSuccess: (role: "owner" | "pro", token: string) => void;
  onLockPro: () => void;
  onClose: () => void;
}

const PRO_FEATURES_HI = [
  "AI Auto-Enhance & AI Look Director (Prompt se color grade)",
  "3-Way Cinema Color Wheels (Lift / Gamma / Gain)",
  "Live RGB Histogram, Zebra Clipping & A/B Look Compare",
  "12 Cinematic Filters & 10 Animated Effects (Glitch, VHS, Glow)",
  "In/Out/Combo Animations, Speed, Rotate & 9:16 Reels Crop",
  "Animated Text Overlays & Custom Watermark",
  "2K & 4K Ultra HD Video Export",
];

const PRO_FEATURES_EN = [
  "AI Auto-Enhance & AI Look Director (Prompt-to-grade)",
  "3-Way Cinema Color Wheels (Lift / Gamma / Gain)",
  "Live RGB Histogram, Zebra Clipping & A/B Snapshots",
  "12 Cinematic Filters & 10 Animated Effects (Glitch, VHS, Glow)",
  "In/Out/Combo Animations, Speed, Rotate & 9:16 Crop",
  "Animated Text Overlays & Custom Corner Watermark",
  "2K & 4K Ultra HD Video Export",
];

export function SubscriptionModal({
  open,
  featureName,
  language,
  isPro,
  onUnlockSuccess,
  onLockPro,
  onClose,
}: SubscriptionModalProps) {
  const [copied, setCopied] = useState(false);
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  if (!open) return null;

  const features = language === "hi" ? PRO_FEATURES_HI : PRO_FEATURES_EN;
  const upiLink = getUpiPaymentLink();
  const hasUpi = Boolean(SUBSCRIPTION_CONFIG.upiId.trim());
  const waMsg =
    language === "hi"
      ? `Namaste ${SUBSCRIPTION_CONFIG.ownerName} ji, maine ${SUBSCRIPTION_CONFIG.planName} (₹${SUBSCRIPTION_CONFIG.priceInr}) ke liye payment kar diya hai. Kripya activate kar dein.`
      : `Hi ${SUBSCRIPTION_CONFIG.ownerName}, I have paid ₹${SUBSCRIPTION_CONFIG.priceInr} for ${SUBSCRIPTION_CONFIG.planName}. Please activate my access.`;
  const waLink = getWhatsappLink(waMsg);

  const handleCopyUpi = async () => {
    if (!hasUpi) return;
    try {
      await navigator.clipboard.writeText(SUBSCRIPTION_CONFIG.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleVerifyCode = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setVerifying(true);
    setVerifyError(null);
    try {
      const res = await fetch("/api/verify-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.unlocked || typeof payload?.token !== "string") {
        throw new Error(payload?.error || "Verification failed.");
      }
      setCode("");
      onUnlockSuccess(payload.role === "owner" ? "owner" : "pro", payload.token);
      onClose();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "Could not verify code.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#121417] border border-white/[0.12] rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto studio-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5A623]">
              {isPro ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{isPro ? `${SUBSCRIPTION_CONFIG.planName} Active` : SUBSCRIPTION_CONFIG.planName}</span>
            </div>
            <h2 id="pro-modal-title" className="font-display text-2xl font-bold text-white">
              {isPro ? (
                language === "hi" ? "Sabhi Pro Features Chalu Hain" : "All Pro Features Unlocked"
              ) : (
                <>
                  ₹{SUBSCRIPTION_CONFIG.priceInr}{" "}
                  <span className="text-sm font-normal text-neutral-400">
                    {language === "hi" ? "Subscription" : "Pro Plan"}
                  </span>
                </>
              )}
            </h2>
            {!isPro && featureName && (
              <p className="text-xs text-neutral-400">
                {language === "hi"
                  ? `${featureName} unlock karne ke liye Pro subscription lein.`
                  : `Upgrade to unlock ${featureName} and all Pro editing tools.`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isPro ? (
            <div className="space-y-4">
              <p className="text-sm text-neutral-300 leading-relaxed">
                {language === "hi"
                  ? "Owner / Pro mode active hai. Aap sabhi editing, Pro Lab, AI tools, aur 2K/4K export use kar sakte hain."
                  : "Owner / Pro access is active in this browser. All editing tools, Pro Lab, AI Director, and 2K/4K export are unlocked."}
              </p>
              <button
                type="button"
                onClick={() => {
                  onLockPro();
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-white/15 hover:border-white/30 text-xs font-medium text-neutral-200 transition-colors"
              >
                {language === "hi"
                  ? "Lock Karein (User View Test Karein)"
                  : "Lock Pro (Preview as Free User)"}
              </button>
            </div>
          ) : (
            <>
              <ul className="space-y-2">
                {features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs text-neutral-200 leading-relaxed">
                    <Check className="w-3.5 h-3.5 text-[#F5A623] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="p-4 rounded-xl bg-[#171A1F] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-white">
                  {language === "hi"
                    ? `Payment Details (Owner: ${SUBSCRIPTION_CONFIG.ownerName})`
                    : `Payment Details (Owner: ${SUBSCRIPTION_CONFIG.ownerName})`}
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-[#0E1013] border border-white/[0.08]">
                    <span className="text-neutral-400">UPI ID</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tabular text-white truncate">
                        {SUBSCRIPTION_CONFIG.upiId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="text-[#F5A623] hover:text-[#FCD34D] shrink-0"
                        aria-label="Copy UPI ID"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-[#0E1013] border border-white/[0.08]">
                    <span className="text-neutral-400">WhatsApp</span>
                    <span className="font-mono-tabular text-white">
                      {SUBSCRIPTION_CONFIG.whatsappNumber}
                    </span>
                  </div>
                </div>

                {upiLink && (
                  <a
                    href={upiLink}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] font-semibold text-xs transition-colors"
                  >
                    {language === "hi"
                      ? `UPI se ₹${SUBSCRIPTION_CONFIG.priceInr} Pay Karein`
                      : `Pay ₹${SUBSCRIPTION_CONFIG.priceInr} via UPI`}
                  </a>
                )}

                {waLink && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {language === "hi"
                      ? "Payment Screenshot WhatsApp par Bhejein"
                      : "Send Payment Screenshot on WhatsApp"}
                  </a>
                )}
              </div>

              {/* Owner / Activation Code section */}
              <div className="pt-2 border-t border-white/[0.08]">
                {!showCodeBox ? (
                  <button
                    type="button"
                    onClick={() => setShowCodeBox(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-[#F5A623] transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {language === "hi"
                      ? "Owner ya Activation Code hai? Yahan Unlock karein"
                      : "Have an owner or activation code?"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <label htmlFor="owner-code-input" className="text-xs font-medium text-neutral-300">
                      {language === "hi" ? "Owner / Activation Code daalein" : "Enter Owner / Activation Code"}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="owner-code-input"
                        type="password"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleVerifyCode();
                        }}
                        placeholder="••••••••"
                        className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-[#171A1F] border border-white/15 text-white focus:outline-none focus:border-[#F5A623]"
                      />
                      <button
                        type="button"
                        disabled={verifying || !code.trim()}
                        onClick={handleVerifyCode}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] disabled:opacity-50 text-[#0B0C0E] font-semibold text-xs shrink-0"
                      >
                        {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                        {language === "hi" ? "Unlock" : "Unlock"}
                      </button>
                    </div>
                    {verifyError && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-[11px] text-red-200">
                        <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        <span>{verifyError}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
