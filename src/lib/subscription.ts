export const SUBSCRIPTION_CONFIG = {
  ownerName: "Sumit Kumar",
  planName: "ClearFrame Pro",
  priceInr: 300,
  upiId: "6203865643@axl",
  whatsappNumber: "+91 8409510480",
};

export const FREE_PRESET_IDS = new Set(["ultra-rescue", "balanced-hd", "portrait-face"]);

export const PRO_TABS = new Set(["pro", "filters", "effects", "animate", "text"]);

export const PRO_RESOLUTIONS = new Set(["1440p", "2160p"]);

export function getUpiPaymentLink(): string | null {
  if (!SUBSCRIPTION_CONFIG.upiId.trim()) return null;
  const pa = encodeURIComponent(SUBSCRIPTION_CONFIG.upiId.trim());
  const pn = encodeURIComponent(SUBSCRIPTION_CONFIG.ownerName);
  const tn = encodeURIComponent(`${SUBSCRIPTION_CONFIG.planName} Subscription`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${SUBSCRIPTION_CONFIG.priceInr}&cu=INR&tn=${tn}`;
}

export function getWhatsappLink(message: string): string | null {
  const digits = SUBSCRIPTION_CONFIG.whatsappNumber.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
