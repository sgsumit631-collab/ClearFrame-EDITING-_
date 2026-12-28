import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB binary image
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

// Ephemeral fallback avoids predictable hardcoded secrets when SESSION_SECRET is unset
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

type SessionRole = "owner" | "pro";

function sha256Digest(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function timingSafeMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  return crypto.timingSafeEqual(sha256Digest(a), sha256Digest(b));
}

function signSessionToken(role: SessionRole): string {
  const payload = Buffer.from(
    JSON.stringify({ role, exp: Date.now() + TOKEN_TTL_MS, n: crypto.randomBytes(8).toString("hex") }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): SessionRole | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    if (parsed.role === "owner" || parsed.role === "pro") return parsed.role;
    return null;
  } catch {
    return null;
  }
}

function isValidBase64(data: string): boolean {
  const cleaned = data.replace(/\s+/g, "");
  return cleaned.length > 0 && cleaned.length % 4 === 0 && BASE64_PATTERN.test(cleaned);
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      const retryAfter = Math.ceil((windowMs - (now - recent[0])) / 1000);
      res.setHeader("Retry-After", String(Math.max(1, retryAfter)));
      res.status(429).json({
        error: "Too many attempts. Please wait a moment before trying again.",
      });
      return;
    }
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 2000) {
      for (const [key, list] of hits.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) hits.delete(key);
      }
    }
    next();
  };
}

function requireProSession(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const role = token ? verifySessionToken(token) : null;
  if (!role) {
    res.status(401).json({
      error: "Please unlock ClearFrame Pro or Owner mode to use AI tools.",
    });
    return;
  }
  next();
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

async function createServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers (preserve cross-origin preview iframe embedding)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    if (isProduction) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });

  app.use(express.json({ limit: "10mb" }));

  // Handle malformed JSON safely without leaking stack traces
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: "Invalid request payload." });
      return;
    }
    next(err);
  });

  const verifyLimiter = createRateLimiter(6, 15 * 60 * 1000);
  const aiLimiter = createRateLimiter(20, 10 * 60 * 1000);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/verify-owner", verifyLimiter, async (req, res) => {
    const submitted = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!submitted || submitted.length > 200) {
      res.status(400).json({ unlocked: false, error: "Please enter a valid owner or activation code." });
      return;
    }

    const ownerCode = (process.env.OWNER_ACCESS_CODE || "").trim();
    const licenseCodes: string[] = [];
    const licenseRaw = (process.env.PRO_LICENSE_CODES || "").trim();
    if (licenseRaw) {
      for (const part of licenseRaw.split(",")) {
        const cleaned = part.trim();
        if (cleaned) licenseCodes.push(cleaned);
      }
    }

    if (!ownerCode && licenseCodes.length === 0) {
      res.status(503).json({
        unlocked: false,
        error:
          "OWNER_ACCESS_CODE is not set yet. Add your private code in AI Studio under Settings > Secrets.",
      });
      return;
    }

    const isOwner = ownerCode ? timingSafeMatch(submitted, ownerCode) : false;
    const isLicense = licenseCodes.some((candidate) => timingSafeMatch(submitted, candidate));

    if (!isOwner && !isLicense) {
      await new Promise((r) => setTimeout(r, 350));
      res.status(403).json({ unlocked: false, error: "Invalid code. Please check and try again." });
      return;
    }

    const role: SessionRole = isOwner ? "owner" : "pro";
    const token = signSessionToken(role);
    res.json({ unlocked: true, role, token });
  });

  app.post("/api/analyze-frame", aiLimiter, requireProSession, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "AI analysis is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
        return;
      }

      const body = req.body ?? {};
      const rawImage = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
      const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "image/jpeg";
      const language = body.language === "hi" ? "hi" : "en";
      const width = Number(body.width) || 0;
      const height = Number(body.height) || 0;

      if (!rawImage) {
        res.status(400).json({ error: "No video frame was provided for analysis." });
        return;
      }

      if (!ALLOWED_MIMES.has(mimeType)) {
        res.status(400).json({ error: "Unsupported frame image format." });
        return;
      }

      if (rawImage.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(413).json({ error: "Captured frame is too large. Please try again." });
        return;
      }

      const base64Data = (rawImage.includes(",") ? rawImage.split(",").pop() || "" : rawImage).trim();
      if (!isValidBase64(base64Data)) {
        res.status(400).json({ error: "Malformed frame image data." });
        return;
      }

      const langDirective =
        language === "hi"
          ? "Write summary, sceneType, issues, and tips in simple, friendly Hinglish (Roman Hindi mixed with clear English words like sharpen, noise, contrast, light, HD)."
          : "Write summary, sceneType, issues, and tips in crisp, plain English.";

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: [
          "You are a senior video restoration colorist and mastering engineer.",
          "Inspect the provided video frame carefully for softness/blur, sensor noise/grain, compression blocking, crushed shadows, blown highlights, flat contrast, color cast, and dull saturation.",
          "Return calibrated shader restoration parameters to make this video look crisp, natural, clean, and high-definition WITHOUT over-sharpening halos or unnatural oversaturation.",
          "Slider ranges:",
          "- sharpness: 0 to 100 (typical good range 28-72)",
          "- denoise: 0 to 100 (typical good range 15-65; higher for grainy/low-light)",
          "- deblock: 0 to 100 (compression artifact smoothing, 10-55)",
          "- clarity: 0 to 100 (local midtone micro-contrast, 18-62)",
          "- exposure: -50 to 50 (brightness lift/pull)",
          "- contrast: -30 to 60 (typical 8-32)",
          "- shadows: 0 to 100 (shadow recovery, 10-65 for dark scenes)",
          "- highlights: -50 to 50 (highlight recovery, negative pulls bright skies)",
          "- saturation: -40 to 60 (typical 6-26)",
          "- vibrance: -20 to 60 (skin-safe boost, typical 12-38)",
          "- temperature: -40 to 40 (negative cooler, positive warmer)",
          "- recommendedTarget: one of '1080p', '1440p', '2160p'",
          langDirective,
        ].join("\n"),
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: `Analyze this video frame${width && height ? ` (source resolution ${width}x${height})` : ""} and return the exact optimal enhancement parameters and concise diagnosis as JSON.`,
          },
        ],
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              sceneType: { type: "string" },
              summary: { type: "string" },
              issues: {
                type: "array",
                items: { type: "string" },
              },
              tips: {
                type: "array",
                items: { type: "string" },
              },
              recommendedTarget: {
                type: "string",
                enum: ["1080p", "1440p", "2160p"],
              },
              settings: {
                type: "object",
                properties: {
                  sharpness: { type: "number" },
                  denoise: { type: "number" },
                  deblock: { type: "number" },
                  clarity: { type: "number" },
                  exposure: { type: "number" },
                  contrast: { type: "number" },
                  shadows: { type: "number" },
                  highlights: { type: "number" },
                  saturation: { type: "number" },
                  vibrance: { type: "number" },
                  temperature: { type: "number" },
                },
                required: [
                  "sharpness",
                  "denoise",
                  "deblock",
                  "clarity",
                  "exposure",
                  "contrast",
                  "shadows",
                  "highlights",
                  "saturation",
                  "vibrance",
                  "temperature",
                ],
              },
            },
            required: ["sceneType", "summary", "issues", "tips", "recommendedTarget", "settings"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "AI returned an empty analysis response." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const s = parsed.settings ?? {};

      const safeResult = {
        sceneType: typeof parsed.sceneType === "string" ? parsed.sceneType.slice(0, 80) : "Video Scene",
        summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 320) : "",
        issues: Array.isArray(parsed.issues)
          ? parsed.issues.filter((x: unknown) => typeof x === "string").slice(0, 4)
          : [],
        tips: Array.isArray(parsed.tips)
          ? parsed.tips.filter((x: unknown) => typeof x === "string").slice(0, 3)
          : [],
        recommendedTarget:
          parsed.recommendedTarget === "2160p" || parsed.recommendedTarget === "1440p"
            ? parsed.recommendedTarget
            : "1080p",
        settings: {
          sharpness: Math.round(clamp(Number(s.sharpness), 0, 100)),
          denoise: Math.round(clamp(Number(s.denoise), 0, 100)),
          deblock: Math.round(clamp(Number(s.deblock), 0, 100)),
          clarity: Math.round(clamp(Number(s.clarity), 0, 100)),
          exposure: Math.round(clamp(Number(s.exposure), -50, 50)),
          contrast: Math.round(clamp(Number(s.contrast), -30, 60)),
          shadows: Math.round(clamp(Number(s.shadows), 0, 100)),
          highlights: Math.round(clamp(Number(s.highlights), -50, 50)),
          saturation: Math.round(clamp(Number(s.saturation), -40, 60)),
          vibrance: Math.round(clamp(Number(s.vibrance), -20, 60)),
          temperature: Math.round(clamp(Number(s.temperature), -40, 40)),
          tint: 0,
          fade: 0,
          grain: 0,
          vignette: 0,
          lift: { x: 0, y: 0 },
          gamma: { x: 0, y: 0 },
          gain: { x: 0, y: 0 },
        },
      };

      res.json(safeResult);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to analyze the video frame.";
      console.error("[analyze-frame]", message);
      const isQuota = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
      const isKey = message.includes("API_KEY") || message.includes("403") || message.includes("PERMISSION_DENIED");
      res.status(isQuota ? 429 : isKey ? 403 : 500).json({
        error: isQuota
          ? "AI quota reached right now. Please try again shortly."
          : isKey
            ? "AI service authentication failed. Please contact the app owner."
            : "Frame analysis failed. Please try again.",
      });
    }
  });

  app.post("/api/ai-director", aiLimiter, requireProSession, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "AI Look Director is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
        return;
      }

      const body = req.body ?? {};
      const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 400) : "";
      const language = body.language === "hi" ? "hi" : "en";
      const rawImage = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
      const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "image/jpeg";

      if (!prompt) {
        res.status(400).json({ error: "Please describe the look or mood you want." });
        return;
      }

      if (rawImage && (!ALLOWED_MIMES.has(mimeType) || rawImage.length > MAX_IMAGE_BASE64_LENGTH)) {
        res.status(400).json({ error: "Invalid frame payload." });
        return;
      }

      const langDirective =
        language === "hi"
          ? "Write title, explanation, hookCaption, and hashtags in natural friendly Hinglish."
          : "Write title, explanation, hookCaption, and hashtags in crisp plain English.";

      const inputBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      if (rawImage) {
        const base64Data = (rawImage.includes(",") ? rawImage.split(",").pop() || "" : rawImage).trim();
        if (!isValidBase64(base64Data)) {
          res.status(400).json({ error: "Malformed frame image data." });
          return;
        }
        inputBlocks.push({
          type: "image",
          mime_type: mimeType,
          data: base64Data,
        });
      }

      inputBlocks.push({
        type: "text",
        text: `Design a cinema-grade video look and short viral hook caption matching this direction: "${prompt}".`,
      });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: [
          "You are an elite Hollywood DI colorist and viral short-form video director.",
          "Given the user's look description (and optional video frame), output an exact, cohesive visual recipe JSON for a real-time WebGL grading engine.",
          "Valid filterId values: 'none','teal-orange','warm-sunset','moody-dark','film-35mm','vivid-pop','cyber-night','bw-noir','vintage-fade','golden-hour','cool-arctic','matte-cinema'.",
          "Valid effectId values: 'none','rgb-glitch','vhs-retro','dream-glow','chromatic-lens','pulse-beat','light-leak','edge-neon','retro-sepia','flash-strobe','cinema-bars','lightning-bolt','diamond-sparkle','rain-glass','kaleido-mirror','thermal-cam','halation-35','ripple-wave','speed-lines'.",
          "Color wheel vectors (x,y in -0.5 to 0.5): x positive=warm/orange-red, x negative=cool/cyan-blue; y positive=magenta-gold highlights, y negative=green-teal shadows. Keep subtle (-0.35 to 0.35) for cinema polish.",
          "Valid textStyle values: 'clean','bold-yellow','subtitle','accent-box','minimal'.",
          "Valid aspectRatio values: 'original','9:16','1:1','4:5','16:9'.",
          "hookCaption must be punchy and under 6 words.",
          "hashtags should have 3 to 5 short hashtags without spaces inside each tag.",
          langDirective,
        ].join("\n"),
        input: inputBlocks,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              explanation: { type: "string" },
              hookCaption: { type: "string" },
              hashtags: { type: "array", items: { type: "string" } },
              textStyle: {
                type: "string",
                enum: ["clean", "bold-yellow", "subtitle", "accent-box", "minimal"],
              },
              aspectRatio: {
                type: "string",
                enum: ["original", "9:16", "1:1", "4:5", "16:9"],
              },
              filterId: { type: "string" },
              filterIntensity: { type: "number" },
              effectId: { type: "string" },
              effectIntensity: { type: "number" },
              settings: {
                type: "object",
                properties: {
                  sharpness: { type: "number" },
                  denoise: { type: "number" },
                  deblock: { type: "number" },
                  clarity: { type: "number" },
                  exposure: { type: "number" },
                  contrast: { type: "number" },
                  shadows: { type: "number" },
                  highlights: { type: "number" },
                  saturation: { type: "number" },
                  vibrance: { type: "number" },
                  temperature: { type: "number" },
                  tint: { type: "number" },
                  fade: { type: "number" },
                  grain: { type: "number" },
                  vignette: { type: "number" },
                  liftX: { type: "number" },
                  liftY: { type: "number" },
                  gammaX: { type: "number" },
                  gammaY: { type: "number" },
                  gainX: { type: "number" },
                  gainY: { type: "number" },
                },
                required: [
                  "sharpness",
                  "denoise",
                  "deblock",
                  "clarity",
                  "exposure",
                  "contrast",
                  "shadows",
                  "highlights",
                  "saturation",
                  "vibrance",
                  "temperature",
                  "tint",
                  "fade",
                  "grain",
                  "vignette",
                  "liftX",
                  "liftY",
                  "gammaX",
                  "gammaY",
                  "gainX",
                  "gainY",
                ],
              },
            },
            required: [
              "title",
              "explanation",
              "hookCaption",
              "hashtags",
              "textStyle",
              "aspectRatio",
              "filterId",
              "filterIntensity",
              "effectId",
              "effectIntensity",
              "settings",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "AI Director returned an empty response." });
        return;
      }

      const VALID_FILTERS = new Set([
        "none", "teal-orange", "warm-sunset", "moody-dark", "film-35mm", "vivid-pop",
        "cyber-night", "bw-noir", "vintage-fade", "golden-hour", "cool-arctic", "matte-cinema",
      ]);
      const VALID_EFFECTS = new Set([
        "none", "rgb-glitch", "vhs-retro", "dream-glow", "chromatic-lens", "pulse-beat",
        "light-leak", "edge-neon", "retro-sepia", "flash-strobe", "cinema-bars",
        "lightning-bolt", "diamond-sparkle", "rain-glass", "kaleido-mirror",
        "thermal-cam", "halation-35", "ripple-wave", "speed-lines",
      ]);
      const VALID_STYLES = new Set(["clean", "bold-yellow", "subtitle", "accent-box", "minimal"]);
      const VALID_RATIOS = new Set(["original", "9:16", "1:1", "4:5", "16:9"]);

      const parsed = JSON.parse(rawText);
      const s = parsed.settings ?? {};

      res.json({
        title: typeof parsed.title === "string" ? parsed.title.slice(0, 60) : "Cinema Look",
        explanation: typeof parsed.explanation === "string" ? parsed.explanation.slice(0, 260) : "",
        hookCaption: typeof parsed.hookCaption === "string" ? parsed.hookCaption.slice(0, 60) : "",
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.filter((x: unknown) => typeof x === "string").slice(0, 5)
          : [],
        textStyle: VALID_STYLES.has(parsed.textStyle) ? parsed.textStyle : "clean",
        aspectRatio: VALID_RATIOS.has(parsed.aspectRatio) ? parsed.aspectRatio : "original",
        filterId: VALID_FILTERS.has(parsed.filterId) ? parsed.filterId : "none",
        filterIntensity: Math.round(clamp(Number(s.filterIntensity ?? parsed.filterIntensity), 0, 100)),
        effectId: VALID_EFFECTS.has(parsed.effectId) ? parsed.effectId : "none",
        effectIntensity: Math.round(clamp(Number(parsed.effectIntensity), 0, 100)),
        settings: {
          sharpness: Math.round(clamp(Number(s.sharpness), 0, 100)),
          denoise: Math.round(clamp(Number(s.denoise), 0, 100)),
          deblock: Math.round(clamp(Number(s.deblock), 0, 100)),
          clarity: Math.round(clamp(Number(s.clarity), 0, 100)),
          exposure: Math.round(clamp(Number(s.exposure), -50, 50)),
          contrast: Math.round(clamp(Number(s.contrast), -30, 60)),
          shadows: Math.round(clamp(Number(s.shadows), 0, 100)),
          highlights: Math.round(clamp(Number(s.highlights), -50, 50)),
          saturation: Math.round(clamp(Number(s.saturation), -40, 60)),
          vibrance: Math.round(clamp(Number(s.vibrance), -20, 60)),
          temperature: Math.round(clamp(Number(s.temperature), -40, 40)),
          tint: Math.round(clamp(Number(s.tint), -40, 40)),
          fade: Math.round(clamp(Number(s.fade), 0, 100)),
          grain: Math.round(clamp(Number(s.grain), 0, 100)),
          vignette: Math.round(clamp(Number(s.vignette), 0, 100)),
          lift: {
            x: clamp(Number(s.liftX), -0.6, 0.6),
            y: clamp(Number(s.liftY), -0.6, 0.6),
          },
          gamma: {
            x: clamp(Number(s.gammaX), -0.6, 0.6),
            y: clamp(Number(s.gammaY), -0.6, 0.6),
          },
          gain: {
            x: clamp(Number(s.gainX), -0.6, 0.6),
            y: clamp(Number(s.gainY), -0.6, 0.6),
          },
        },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to generate look recipe.";
      console.error("[ai-director]", message);
      const isQuota = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
      const isKey = message.includes("API_KEY") || message.includes("403") || message.includes("PERMISSION_DENIED");
      res.status(isQuota ? 429 : isKey ? 403 : 500).json({
        error: isQuota
          ? "AI quota reached right now. Please try again shortly."
          : isKey
            ? "AI service authentication failed. Please contact the app owner."
            : "AI Director failed. Please try again.",
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ClearFrame server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start ClearFrame server:", err);
  process.exit(1);
});
