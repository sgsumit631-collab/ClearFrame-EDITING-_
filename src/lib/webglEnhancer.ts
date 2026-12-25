import type { EditConfig, EnhanceSettings, ViewMode } from "../types";
import {
  computeAnimationState,
  DEFAULT_EDIT_CONFIG,
  getEffectIndex,
  getFilterIndex,
} from "./editPresets";

export interface RenderOptions {
  settings: EnhanceSettings;
  editConfig?: EditConfig;
  viewMode: ViewMode;
  splitPos: number; // 0..1
  simulateLowQualitySource?: boolean;
  timeSec?: number;
  clipDuration?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
}

const VERTEX_SHADER_SRC = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

// Real-time GPU Video Restoration + CapCut-style Editing Shader
const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 v_texCoord;

uniform sampler2D u_image;
uniform vec2 u_texelSize;
uniform vec2 u_resolution;
uniform vec2 u_sourceSize;

// Restoration & Adjustment uniforms
uniform float u_sharpness;
uniform float u_denoise;
uniform float u_deblock;
uniform float u_clarity;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_shadows;
uniform float u_highlights;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_temperature;
uniform float u_tint;
uniform float u_fade;
uniform float u_grain;
uniform float u_vignette;
uniform vec2 u_lift;
uniform vec2 u_gamma;
uniform vec2 u_gain;
uniform int u_zebra;
uniform int u_rescueLevel; // 0=standard, 1=strong, 2=maximum ultra rescue

// Pro Lab: Chroma Key & DSLR Bokeh
uniform int u_chromaEnabled;
uniform vec3 u_chromaKeyColor;
uniform float u_chromaSimilarity;
uniform float u_chromaSmoothness;
uniform int u_chromaBgMode; // 0=dark-studio, 1=sunset, 2=clean-white, 3=neon-blue
uniform float u_bokehStrength;
uniform float u_bokehRadius;

// Filter & Effect uniforms
uniform int u_filterId;
uniform float u_filterIntensity;
uniform int u_effectId;
uniform float u_effectIntensity;
uniform float u_effectSpeed;

// Transform & Animation uniforms
uniform float u_rotation;
uniform float u_flipX;
uniform float u_flipY;
uniform float u_animScale;
uniform vec2 u_animOffset;
uniform float u_animOpacity;
uniform float u_animBlur;
uniform float u_animRotate;

// Viewport uniforms
uniform int u_viewMode; // 0=split, 1=side-by-side, 2=enhanced, 3=original
uniform float u_splitPos;
uniform int u_simLowQ;
uniform float u_time;
uniform float u_zoom;
uniform vec2 u_pan;

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Transform output canvas UV -> source texture UV with aspect cover crop, rotation, flip, and animation
vec2 mapSourceUv(vec2 screenUv, bool applyAnim) {
  vec2 uv = screenUv;

  // Apply canvas user zoom & pan
  uv = (uv - 0.5) / max(1.0, u_zoom) + 0.5 + u_pan;

  // Apply animation scale, rotation & offset
  if (applyAnim) {
    vec2 ac = uv - 0.5;
    float acr = cos(u_animRotate);
    float asr = sin(u_animRotate);
    ac = vec2(ac.x * acr - ac.y * asr, ac.x * asr + ac.y * acr);
    uv = ac / max(0.2, u_animScale) + 0.5 - u_animOffset;
  }

  // Flip
  if (u_flipX > 0.5) uv.x = 1.0 - uv.x;
  if (u_flipY > 0.5) uv.y = 1.0 - uv.y;

  // Aspect-ratio cover crop accounting for output resolution & rotated source dimensions
  vec2 centered = uv - 0.5;
  float outAspect = u_resolution.x / max(1.0, u_resolution.y);
  if (u_viewMode == 1) {
    // Side-by-side renders half-width panes
    outAspect = (u_resolution.x * 0.5) / max(1.0, u_resolution.y);
  }
  bool isQuarterRot = abs(sin(u_rotation)) > 0.5;
  vec2 rotSrc = isQuarterRot ? u_sourceSize.yx : u_sourceSize;
  float srcAspect = rotSrc.x / max(1.0, rotSrc.y);

  if (outAspect > srcAspect) {
    centered.y *= (srcAspect / outAspect);
  } else {
    centered.x *= (outAspect / srcAspect);
  }

  // Apply rotation
  float cr = cos(u_rotation);
  float sr = sin(u_rotation);
  vec2 rotated = vec2(
    centered.x * cr - centered.y * sr,
    centered.x * sr + centered.y * cr
  );

  // Re-normalize to texture UV
  if (isQuarterRot) {
    rotated = vec2(rotated.x * (u_sourceSize.y / max(1.0, u_sourceSize.x)), rotated.y * (u_sourceSize.x / max(1.0, u_sourceSize.y)));
  }

  return rotated + 0.5;
}

bool inBounds(vec2 uv) {
  return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
}

vec3 sampleLowQ(vec2 uv) {
  vec2 px = u_texelSize * 2.15;
  vec3 c0 = texture2D(u_image, clamp(uv, 0.0, 1.0)).rgb;
  vec3 c1 = texture2D(u_image, clamp(uv + vec2(px.x, 0.0), 0.0, 1.0)).rgb;
  vec3 c2 = texture2D(u_image, clamp(uv - vec2(px.x, 0.0), 0.0, 1.0)).rgb;
  vec3 c3 = texture2D(u_image, clamp(uv + vec2(0.0, px.y), 0.0, 1.0)).rgb;
  vec3 c4 = texture2D(u_image, clamp(uv - vec2(0.0, px.y), 0.0, 1.0)).rgb;
  vec3 c = c0 * 0.28 + (c1 + c2 + c3 + c4) * 0.18;

  c = c * 0.84 + 0.04;
  c = pow(max(c, 0.0), vec3(1.12));
  float l = luminance(c);
  c = mix(vec3(l), c, 0.74);

  float frameSeed = floor(u_time * 12.0) * 0.17;
  float n1 = hash21(floor(uv * 360.0) + frameSeed) - 0.5;
  float n2 = hash21(floor(uv * 240.0) - frameSeed * 1.3) - 0.5;
  float grainStrength = mix(0.085, 0.032, l);
  c += (n1 * 0.65 + n2 * 0.35) * grainStrength;

  return clamp(c, 0.0, 1.0);
}

// Optimized 9-tap Catmull-Rom bicubic upsampling (eliminates soft bilinear blur on 144p-480p video)
vec3 sampleCatmullRom(vec2 uv) {
  vec2 texSize = 1.0 / max(u_texelSize, vec2(0.0001));
  vec2 samplePos = uv * texSize;
  vec2 texPos1 = floor(samplePos - 0.5) + 0.5;
  vec2 f = samplePos - texPos1;

  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);

  vec2 w12 = w1 + w2;
  vec2 offset12 = w2 / max(vec2(0.0001), w12);

  vec2 texPos0 = (texPos1 - 1.0) / texSize;
  vec2 texPos3 = (texPos1 + 2.0) / texSize;
  vec2 texPos12 = (texPos1 + offset12) / texSize;

  vec3 result = vec3(0.0);
  result += texture2D(u_image, clamp(vec2(texPos0.x, texPos0.y), 0.0, 1.0)).rgb * (w0.x * w0.y);
  result += texture2D(u_image, clamp(vec2(texPos12.x, texPos0.y), 0.0, 1.0)).rgb * (w12.x * w0.y);
  result += texture2D(u_image, clamp(vec2(texPos3.x, texPos0.y), 0.0, 1.0)).rgb * (w3.x * w0.y);

  result += texture2D(u_image, clamp(vec2(texPos0.x, texPos12.y), 0.0, 1.0)).rgb * (w0.x * w12.y);
  result += texture2D(u_image, clamp(vec2(texPos12.x, texPos12.y), 0.0, 1.0)).rgb * (w12.x * w12.y);
  result += texture2D(u_image, clamp(vec2(texPos3.x, texPos12.y), 0.0, 1.0)).rgb * (w3.x * w12.y);

  result += texture2D(u_image, clamp(vec2(texPos0.x, texPos3.y), 0.0, 1.0)).rgb * (w0.x * w3.y);
  result += texture2D(u_image, clamp(vec2(texPos12.x, texPos3.y), 0.0, 1.0)).rgb * (w12.x * w3.y);
  result += texture2D(u_image, clamp(vec2(texPos3.x, texPos3.y), 0.0, 1.0)).rgb * (w3.x * w3.y);

  return clamp(result, 0.0, 1.0);
}

vec3 sampleBase(vec2 uv) {
  if (!inBounds(uv)) return vec3(0.0);
  if (u_simLowQ == 1) {
    vec2 res = 1.0 / max(u_texelSize, vec2(0.0001));
    vec2 p = uv * res - 0.5;
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 w = f * f * (3.0 - 2.0 * f);
    return sampleLowQ((i + w + 0.5) / res);
  }
  if (u_rescueLevel >= 1) {
    return sampleCatmullRom(uv);
  }
  return texture2D(u_image, clamp(uv, 0.0, 1.0)).rgb;
}

vec3 applyCinematicFilter(vec3 c, int filterId) {
  float l = luminance(c);
  if (filterId == 1) {
    // Teal & Orange
    vec3 shadow = vec3(0.02, 0.19, 0.24);
    vec3 highlight = vec3(1.0, 0.66, 0.36);
    vec3 graded = mix(c * (0.82 + shadow * 1.4), c * highlight * 1.08, smoothstep(0.25, 0.85, l));
    graded.b += (1.0 - l) * 0.12;
    graded.r += l * 0.08;
    return clamp((graded - 0.5) * 1.12 + 0.5, 0.0, 1.0);
  }
  if (filterId == 2) {
    // Warm Sunset
    vec3 graded = vec3(c.r * 1.14 + 0.05, c.g * 0.98 + 0.01, c.b * 0.84);
    graded = mix(vec3(l), graded, 1.18);
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 3) {
    // Moody Dark
    vec3 graded = pow(max(c, 0.0), vec3(1.24)) * 0.94;
    graded = mix(vec3(luminance(graded)), graded, 0.72);
    graded.b += (1.0 - l) * 0.04;
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 4) {
    // Film 35mm
    vec3 graded = c * vec3(1.04, 1.01, 0.94) + vec3(0.02, 0.015, 0.005);
    graded = (graded - 0.5) * 1.08 + 0.5;
    graded = mix(graded, vec3(0.08, 0.075, 0.065), (1.0 - l) * 0.22);
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 5) {
    // Vivid Pop
    vec3 graded = (c - 0.5) * 1.2 + 0.5;
    graded = mix(vec3(luminance(graded)), graded, 1.38);
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 6) {
    // Neon Night (Cyber)
    vec3 graded = vec3(c.r * 1.08 + (1.0 - l) * 0.08, c.g * 0.92, c.b * 1.24 + (1.0 - l) * 0.14);
    graded = (graded - 0.5) * 1.16 + 0.5;
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 7) {
    // B&W Noir
    float bw = (l - 0.5) * 1.34 + 0.5;
    return clamp(vec3(bw), 0.0, 1.0);
  }
  if (filterId == 8) {
    // Vintage Fade
    vec3 graded = c * vec3(1.06, 0.99, 0.87) + vec3(0.07, 0.055, 0.04);
    graded = mix(vec3(luminance(graded)), graded, 0.78);
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 9) {
    // Golden Hour
    vec3 graded = vec3(c.r * 1.16 + 0.03, c.g * 1.06 + 0.015, c.b * 0.80);
    graded = (graded - 0.5) * 1.06 + 0.5;
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 10) {
    // Cool Arctic
    vec3 graded = vec3(c.r * 0.88, c.g * 1.01, c.b * 1.16 + 0.04);
    graded = (graded - 0.5) * 1.1 + 0.5;
    return clamp(graded, 0.0, 1.0);
  }
  if (filterId == 11) {
    // Matte Cinema
    vec3 graded = c * 0.86 + 0.07;
    graded = (graded - 0.5) * 1.12 + 0.5;
    graded = mix(vec3(luminance(graded)), graded, 0.88);
    return clamp(graded, 0.0, 1.0);
  }
  return c;
}

vec3 applyEnhancementPipeline(vec2 rawUv, vec2 screenUv) {
  if (!inBounds(rawUv)) return vec3(0.0);

  float t = u_time * max(0.3, u_effectSpeed);
  float eff = clamp(u_effectIntensity / 100.0, 0.0, 1.0);

  // Subtle effect-driven UV distortion (RGB glitch, VHS tracking, beat pulse)
  vec2 uv = rawUv;
  if (u_effectId == 2 && eff > 0.01) {
    // VHS horizontal wave tracking jitter
    float band = step(0.88, hash21(vec2(floor(uv.y * 28.0), floor(t * 8.0))));
    uv.x += (sin(uv.y * 90.0 + t * 14.0) * 0.002 + band * 0.016) * eff;
  } else if (u_effectId == 1 && eff > 0.01) {
    // RGB Glitch micro slice shift
    float slice = step(0.82, hash21(vec2(floor(uv.y * 18.0), floor(t * 10.0))));
    uv.x += (hash21(vec2(floor(t * 12.0), floor(uv.y * 18.0))) - 0.5) * 0.045 * slice * eff;
  } else if (u_effectId == 5 && eff > 0.01) {
    // Beat Pulse subtle zoom
    float beat = pow(abs(sin(t * 3.14159 * 1.6)), 6.0) * eff * 0.055;
    uv = (uv - 0.5) / (1.0 + beat) + 0.5;
  } else if (u_effectId == 14 && eff > 0.01) {
    // Mirror Twin / Kaleido Split symmetry
    float kMix = clamp(eff, 0.0, 1.0);
    vec2 mirrorUv = vec2(abs(rawUv.x - 0.5) * 2.0, rawUv.y);
    if (eff > 0.55) {
      mirrorUv.y = abs(rawUv.y - 0.5) * 2.0;
    }
    uv = mix(rawUv, clamp(mirrorUv, 0.001, 0.999), kMix);
  } else if (u_effectId == 17 && eff > 0.01) {
    // Liquid Water Ripple sine refraction
    float w1 = sin(rawUv.y * 26.0 - t * 5.2) * 0.009 * eff;
    float w2 = cos(rawUv.x * 22.0 + t * 4.1) * 0.007 * eff;
    uv = clamp(rawUv + vec2(w1, w2), 0.001, 0.999);
  }

  vec3 center = sampleBase(uv);
  vec3 cleanSource = u_simLowQ == 1 ? texture2D(u_image, clamp(uv, 0.0, 1.0)).rgb : center;
  float denoiseStrength = u_denoise / 100.0;
  float deblockStrength = u_deblock / 100.0;

  vec3 base = u_simLowQ == 1
    ? mix(center, cleanSource, clamp(denoiseStrength * 1.4 + deblockStrength * 0.9 + 0.35, 0.0, 1.0))
    : center;

  // Bilateral denoise + deblock
  vec2 stepPx = u_texelSize * (1.0 + deblockStrength * 1.35 + u_animBlur * 6.0);
  float sigmaColor = mix(0.035, 0.16, max(denoiseStrength, deblockStrength * 0.85));
  vec3 accum = base;
  float weightSum = 1.0;
  vec3 blurWide = base * 0.25;

  vec2 offsets[8];
  offsets[0] = vec2( 1.0,  0.0);
  offsets[1] = vec2(-1.0,  0.0);
  offsets[2] = vec2( 0.0,  1.0);
  offsets[3] = vec2( 0.0, -1.0);
  offsets[4] = vec2( 1.0,  1.0);
  offsets[5] = vec2(-1.0,  1.0);
  offsets[6] = vec2( 1.0, -1.0);
  offsets[7] = vec2(-1.0, -1.0);

  for (int i = 0; i < 8; i++) {
    vec2 o = offsets[i] * stepPx;
    vec3 nb = u_simLowQ == 1
      ? mix(sampleLowQ(uv + o), texture2D(u_image, clamp(uv + o, 0.0, 1.0)).rgb, clamp(denoiseStrength * 1.3 + 0.35, 0.0, 1.0))
      : texture2D(u_image, clamp(uv + o, 0.0, 1.0)).rgb;

    float spatial = (i < 4) ? 0.85 : 0.55;
    vec3 diff = nb - base;
    float colorDist = dot(diff, diff);
    float rangeW = exp(-colorDist / max(0.0004, 2.0 * sigmaColor * sigmaColor));
    float w = spatial * rangeW;

    accum += nb * w;
    weightSum += w;
    blurWide += nb * ((i < 4) ? 0.125 : 0.0625);
  }

  vec3 denoised = accum / weightSum;

  // Automatic low-resolution boost based on upscale ratio & chosen rescue engine level
  float upscaleBoost = clamp((u_resolution.y / max(1.0, u_sourceSize.y) - 1.0) * 0.55, 0.0, 0.85);
  float rescueAmp = u_rescueLevel == 2 ? 1.0 : (u_rescueLevel == 1 ? 0.55 : 0.0);
  float autoLowQ = clamp(max(upscaleBoost, rescueAmp * 0.7), 0.0, 1.0);

  // Chroma-selective denoise: cleans blocky color blotches harder than fine luminance details
  float lumBase = luminance(base);
  float lumDen = luminance(denoised);
  vec3 chromaBase = base - vec3(lumBase);
  vec3 chromaDen = denoised - vec3(lumDen);

  float lumaSmoothMix = clamp(denoiseStrength * 0.68 + deblockStrength * 0.45 + u_animBlur * 0.85 + rescueAmp * 0.22, 0.0, 0.94);
  float chromaSmoothMix = clamp(lumaSmoothMix + 0.24 + autoLowQ * 0.20, 0.0, 0.96);

  vec3 color = vec3(mix(lumBase, lumDen, lumaSmoothMix)) + mix(chromaBase, chromaDen, chromaSmoothMix);
  color = clamp(color, 0.0, 1.0);

  // Dual-scale halo-clamped sharpening (micro 1px + medium 2.2px detail recovery)
  float sharpAmt = (u_sharpness / 100.0) * (1.55 + autoLowQ * 0.72);
  if (sharpAmt > 0.001) {
    vec2 sp = u_texelSize * (1.0 + autoLowQ * 0.25);
    vec3 n = texture2D(u_image, clamp(uv + vec2(0.0, -sp.y), 0.0, 1.0)).rgb;
    vec3 s = texture2D(u_image, clamp(uv + vec2(0.0,  sp.y), 0.0, 1.0)).rgb;
    vec3 e = texture2D(u_image, clamp(uv + vec2( sp.x, 0.0), 0.0, 1.0)).rgb;
    vec3 w = texture2D(u_image, clamp(uv + vec2(-sp.x, 0.0), 0.0, 1.0)).rgb;
    vec3 blur = (n + s + e + w) * 0.25;
    vec3 ref = u_simLowQ == 1 ? cleanSource : color;
    vec3 fineDetail = ref - blur;
    float edgeMag = length(fineDetail);
    float coring = smoothstep(0.005, 0.028, edgeMag);
    fineDetail = clamp(fineDetail, vec3(-0.20), vec3(0.20)) * coring;

    // Medium structure recovery helps blurry low-res faces, text, and architecture pop
    vec3 medDetail = clamp(ref - blurWide, vec3(-0.16), vec3(0.16)) * smoothstep(0.01, 0.06, length(ref - blurWide));
    color = clamp(color + fineDetail * sharpAmt + medDetail * (sharpAmt * (0.28 + rescueAmp * 0.25)), 0.0, 1.0);
  }

  // Local Clarity & gentle dehaze anchor for foggy compressed video
  float clarityAmt = (u_clarity / 100.0) * (0.85 + rescueAmp * 0.35);
  if (clarityAmt > 0.001) {
    vec3 localHigh = color - blurWide;
    float lum = luminance(color);
    float midWeight = clamp(1.0 - abs(lum - 0.5) * 1.85, 0.15, 1.0);
    color = clamp(color + localHigh * clarityAmt * midWeight, 0.0, 1.0);
  }
  if (u_rescueLevel == 2) {
    // Subtle dehaze lifts murky gray blacks typical of WhatsApp / 240p compressed clips
    color = clamp((color - 0.025) / 0.955, 0.0, 1.0);
  }

  // Exposure
  float expStops = (u_exposure / 50.0) * 0.85;
  color *= pow(2.0, expStops);

  // Shadows & Highlights recovery
  float lum = luminance(clamp(color, 0.0, 1.0));
  color += pow(1.0 - lum, 2.2) * ((u_shadows / 100.0) * 0.42) * (color + 0.08);
  color += smoothstep(0.45, 1.0, lum) * ((u_highlights / 50.0) * 0.28) * 0.55;
  color = max(color, vec3(0.0));
  color = mix(color, color / (1.0 + color * 0.22) * 1.18, 0.35);

  // Contrast
  float contrastFactor = 1.0 + (u_contrast / 60.0) * 0.55;
  color = (color - 0.5) * contrastFactor + 0.5;

  // Temperature & Tint
  float temp = (u_temperature / 40.0) * 0.08;
  float tint = (u_tint / 40.0) * 0.07;
  color.r += temp + tint * 0.4;
  color.g -= tint * 0.55;
  color.b -= temp - tint * 0.4;

  // 3-Way Cinema Color Wheels (Lift=Shadows, Gamma=Midtones, Gain=Highlights)
  float lWheel = luminance(clamp(color, 0.0, 1.0));
  vec3 liftTint = vec3(u_lift.x * 0.42, -u_lift.x * 0.08 - u_lift.y * 0.25, -u_lift.x * 0.42 + u_lift.y * 0.35);
  vec3 gammaTint = vec3(u_gamma.x * 0.38, -u_gamma.y * 0.22, -u_gamma.x * 0.38 + u_gamma.y * 0.30);
  vec3 gainTint = vec3(u_gain.x * 0.44 + u_gain.y * 0.14, u_gain.y * 0.10, -u_gain.x * 0.42 + u_gain.y * 0.22);

  float wLift = pow(1.0 - lWheel, 1.9);
  float wGain = pow(lWheel, 1.7);
  float wGamma = clamp(1.0 - abs(lWheel - 0.5) * 1.9, 0.0, 1.0);
  color += liftTint * wLift + gammaTint * wGamma + gainTint * wGain;

  // Saturation & skin-safe Vibrance
  color = clamp(color, 0.0, 1.0);
  color = mix(vec3(luminance(color)), color, 1.0 + (u_saturation / 60.0) * 0.65);

  if (abs(u_vibrance) > 0.1) {
    float maxC = max(color.r, max(color.g, color.b));
    float minC = min(color.r, min(color.g, color.b));
    float curSat = maxC - minC;
    float skinProtect = smoothstep(0.15, 0.45, abs(color.r - color.b));
    float vibAmt = (u_vibrance / 60.0) * 0.72 * (1.0 - curSat * 0.85) * (1.0 - skinProtect * 0.28);
    color = mix(vec3(luminance(color)), color, 1.0 + vibAmt);
  }

  // Apply Cinematic Filter LUT
  if (u_filterId > 0 && u_filterIntensity > 0.5) {
    vec3 filtered = applyCinematicFilter(clamp(color, 0.0, 1.0), u_filterId);
    color = mix(color, filtered, clamp(u_filterIntensity / 100.0, 0.0, 1.0));
  }

  // Apply CapCut-style Animated Effects
  if (u_effectId > 0 && eff > 0.01) {
    if (u_effectId == 1) {
      // RGB Glitch color split
      float shift = (0.008 + 0.012 * step(0.75, sin(t * 17.0))) * eff;
      float rCh = texture2D(u_image, clamp(uv + vec2(shift, 0.0), 0.0, 1.0)).r;
      float bCh = texture2D(u_image, clamp(uv - vec2(shift, 0.0), 0.0, 1.0)).b;
      color = mix(color, vec3(rCh, color.g, bCh), 0.8 * eff);
    } else if (u_effectId == 2) {
      // VHS Retro scanlines + warm bleed
      float scan = 0.88 + 0.12 * sin(screenUv.y * u_resolution.y * 1.45 + t * 18.0);
      float rBleed = texture2D(u_image, clamp(uv + vec2(0.004 * eff, 0.0), 0.0, 1.0)).r;
      color.r = mix(color.r, rBleed, 0.5 * eff);
      color *= mix(1.0, scan, eff * 0.85);
      color += vec3(0.03, 0.015, 0.03) * eff;
    } else if (u_effectId == 3) {
      // Soft Dream Glow / Halation bloom
      float bl = smoothstep(0.45, 0.95, luminance(blurWide));
      color += blurWide * bl * 0.85 * eff;
      color = mix(color, blurWide * 1.12, 0.22 * eff);
    } else if (u_effectId == 4) {
      // Chromatic Lens radial prism
      vec2 dir = (screenUv - 0.5) * 0.016 * eff;
      float rCh = texture2D(u_image, clamp(uv + dir, 0.0, 1.0)).r;
      float bCh = texture2D(u_image, clamp(uv - dir, 0.0, 1.0)).b;
      color = vec3(mix(color.r, rCh, 0.85), color.g, mix(color.b, bCh, 0.85));
    } else if (u_effectId == 5) {
      // Beat Pulse brightness glow
      float beat = pow(abs(sin(t * 3.14159 * 1.6)), 6.0);
      color *= 1.0 + beat * 0.28 * eff;
    } else if (u_effectId == 6) {
      // Light Leak drifting warm flare
      vec2 flarePos = vec2(0.2 + 0.6 * (0.5 + 0.5 * sin(t * 0.55)), 0.3 + 0.4 * (0.5 + 0.5 * cos(t * 0.42)));
      float d = length((screenUv - flarePos) * vec2(1.0, 0.7));
      float leak = exp(-d * 3.2) * eff * 0.72;
      color += vec3(1.0, 0.52, 0.16) * leak;
    } else if (u_effectId == 7) {
      // Outline Glow (edge detection highlight)
      vec2 ep = u_texelSize * 1.4;
      vec3 gx = texture2D(u_image, clamp(uv + vec2(ep.x, 0.0), 0.0, 1.0)).rgb - texture2D(u_image, clamp(uv - vec2(ep.x, 0.0), 0.0, 1.0)).rgb;
      vec3 gy = texture2D(u_image, clamp(uv + vec2(0.0, ep.y), 0.0, 1.0)).rgb - texture2D(u_image, clamp(uv - vec2(0.0, ep.y), 0.0, 1.0)).rgb;
      float edge = clamp(length(gx) + length(gy), 0.0, 1.0);
      vec3 neonColor = mix(vec3(0.96, 0.65, 0.14), vec3(0.2, 0.85, 1.0), 0.5 + 0.5 * sin(t * 2.0 + screenUv.y * 4.0));
      color = mix(color * (1.0 - 0.55 * eff), color + neonColor * edge * 1.8, eff);
    } else if (u_effectId == 8) {
      // Old Sepia archive tone + subtle grain
      float l2 = luminance(color);
      vec3 sepia = vec3(l2 * 1.12, l2 * 0.94, l2 * 0.70);
      color = mix(color, sepia, eff);
      float gr = (hash21(screenUv * 420.0 + fract(t * 3.7)) - 0.5) * 0.1 * eff;
      color += gr;
    } else if (u_effectId == 9) {
      // Flash Strobe beat cut
      float flash = pow(abs(sin(t * 3.14159 * 1.25)), 14.0) * 0.75 * eff;
      color += vec3(flash);
    } else if (u_effectId == 11) {
      // Thunder Strike / Lightning Bolt branching flash
      float phase = hash21(vec2(floor(t * 3.2), 7.1));
      float trigger = step(0.68, phase) * pow(1.0 - fract(t * 3.2), 2.5);
      float bx = 0.25 + 0.5 * hash21(vec2(floor(t * 3.2), 3.3));
      float jag = (hash21(vec2(floor(screenUv.y * 22.0), floor(t * 14.0))) - 0.5) * 0.09;
      float boltDist = abs(screenUv.x - (bx + jag + sin(screenUv.y * 12.0) * 0.04));
      float boltCore = exp(-boltDist * 65.0) * trigger;
      float boltGlow = exp(-boltDist * 10.0) * trigger * 0.55;
      color += vec3(0.76, 0.88, 1.0) * (boltCore * 1.8 + boltGlow + trigger * 0.22) * eff;
    } else if (u_effectId == 12) {
      // Diamond Star Sparkle twinkling on bright highlights
      vec2 grid = floor(screenUv * 12.0);
      vec2 cell = fract(screenUv * 12.0) - 0.5;
      float rnd = hash21(grid + 1.3);
      float blink = pow(max(0.0, sin(t * (2.6 + rnd * 3.5) + rnd * 12.0)), 10.0);
      float starH = exp(-abs(cell.y) * 26.0) * exp(-abs(cell.x) * 4.5);
      float starV = exp(-abs(cell.x) * 26.0) * exp(-abs(cell.y) * 4.5);
      float sparkle = (starH + starV) * blink * smoothstep(0.32, 0.85, lum + rnd * 0.3);
      color += vec3(1.0, 0.96, 0.82) * sparkle * 1.35 * eff;
    } else if (u_effectId == 13) {
      // Rain Lens moving streaks + cool atmosphere
      float rCol = floor(screenUv.x * 42.0);
      float rSeed = hash21(vec2(rCol, 9.2));
      float rY = fract(screenUv.y + t * (1.25 + rSeed * 1.4) + rSeed * 5.0);
      float streak = smoothstep(0.0, 0.03, rY) * (1.0 - smoothstep(0.03, 0.28, rY));
      float thin = 1.0 - smoothstep(0.18, 0.48, abs(fract(screenUv.x * 42.0) - 0.5));
      float drop = streak * thin * step(0.55, rSeed);
      color = mix(color, color * vec3(0.88, 0.95, 1.05), 0.35 * eff);
      color += vec3(0.75, 0.88, 1.0) * drop * 0.55 * eff;
    } else if (u_effectId == 15) {
      // Thermal Infrared Heat Vision color ramp
      float h = clamp(lum * 1.15, 0.0, 1.0);
      vec3 c0 = vec3(0.08, 0.02, 0.28);
      vec3 c1 = vec3(0.65, 0.05, 0.38);
      vec3 c2 = vec3(0.98, 0.48, 0.06);
      vec3 c3 = vec3(1.0, 0.98, 0.72);
      vec3 therm = h < 0.35 ? mix(c0, c1, h / 0.35) : h < 0.7 ? mix(c1, c2, (h - 0.35) / 0.35) : mix(c2, c3, (h - 0.7) / 0.3);
      color = mix(color, therm, eff);
    } else if (u_effectId == 16) {
      // 35mm Hollywood Red Halation rim bloom on bright lights
      float bright = smoothstep(0.52, 0.98, luminance(blurWide));
      color += vec3(1.0, 0.22, 0.08) * bright * 0.95 * eff;
      color += vec3(1.0, 0.56, 0.24) * bright * 0.35 * eff;
    } else if (u_effectId == 18) {
      // Anime / Reel Radial Speed Lines keeping center crisp
      vec2 sc = screenUv - 0.5;
      float dist = length(sc);
      float angle = atan(sc.y, sc.x);
      float rays = pow(abs(sin(angle * 36.0 + floor(t * 14.0) * 1.7)), 14.0);
      float mask = smoothstep(0.22, 0.62, dist);
      color = mix(color, vec3(1.0, 0.98, 0.92), rays * mask * 0.85 * eff);
    }
  }

  // Fade (lifted cinematic blacks)
  if (u_fade > 0.5) {
    float f = (u_fade / 100.0) * 0.24;
    color = color * (1.0 - f) + f;
  }

  // Film Grain
  if (u_grain > 0.5) {
    float g = (hash21(screenUv * vec2(640.0, 360.0) + floor(u_time * 24.0) * 0.73) - 0.5) * (u_grain / 100.0) * 0.16;
    color += g;
  }

  // Vignette
  if (u_vignette > 0.5) {
    float d = length((screenUv - 0.5) * vec2(1.15, 1.05));
    float vig = 1.0 - smoothstep(0.32, 0.92, d) * (u_vignette / 100.0) * 0.72;
    color *= vig;
  }

  // Cinema Bars letterbox overlay (effectId == 10)
  if (u_effectId == 10 && eff > 0.01) {
    float barHeight = 0.115 * eff;
    if (screenUv.y < barHeight || screenUv.y > 1.0 - barHeight) {
      return vec3(0.0);
    }
  }

  // Radial Tilt-Shift DSLR Bokeh Blur (keeps center crisp, softens edges)
  if (u_bokehStrength > 0.5) {
    float distCenter = length((screenUv - 0.5) * vec2(1.0, 1.05));
    float mask = smoothstep(u_bokehRadius * 0.65, u_bokehRadius + 0.35, distCenter);
    if (mask > 0.01) {
      vec2 bStep = u_texelSize * (mask * (u_bokehStrength / 100.0) * 6.5);
      vec3 bSum = color;
      bSum += texture2D(u_image, clamp(uv + vec2( bStep.x,  0.0), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2(-bStep.x,  0.0), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2( 0.0,  bStep.y), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2( 0.0, -bStep.y), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2( bStep.x,  bStep.y), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2(-bStep.x,  bStep.y), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2( bStep.x, -bStep.y), 0.0, 1.0)).rgb;
      bSum += texture2D(u_image, clamp(uv + vec2(-bStep.x, -bStep.y), 0.0, 1.0)).rgb;
      vec3 blurred = bSum / 9.0;
      color = mix(color, blurred, mask * clamp(u_bokehStrength / 100.0, 0.0, 1.0));
    }
  }

  // Real-Time Chroma Key / Green Screen Remover with Studio Background
  if (u_chromaEnabled == 1) {
    float keyDist = distance(base, u_chromaKeyColor);
    float matte = smoothstep(u_chromaSimilarity, u_chromaSimilarity + max(0.02, u_chromaSmoothness), keyDist);
    vec3 bgCol = vec3(0.07, 0.08, 0.11);
    if (u_chromaBgMode == 0) {
      // Dark Studio radial gradient
      float g = 1.0 - length((screenUv - vec2(0.5, 0.4)) * 1.25);
      bgCol = mix(vec3(0.04, 0.05, 0.07), vec3(0.16, 0.18, 0.23), clamp(g, 0.0, 1.0));
    } else if (u_chromaBgMode == 1) {
      // Sunset warm gradient
      bgCol = mix(vec3(0.95, 0.42, 0.18), vec3(0.24, 0.09, 0.26), screenUv.y);
    } else if (u_chromaBgMode == 2) {
      // Clean White studio cyclorama
      bgCol = mix(vec3(0.94, 0.95, 0.97), vec3(0.84, 0.86, 0.90), screenUv.y);
    } else {
      // Deep Neon Blue studio
      bgCol = mix(vec3(0.03, 0.16, 0.36), vec3(0.05, 0.04, 0.16), screenUv.y);
    }
    color = mix(bgCol, color, matte);
  }

  // Animation opacity fade
  color *= clamp(u_animOpacity, 0.0, 1.0);

  // Optional Broadcast Zebra Highlight Clipping Warning (>95% luminance)
  if (u_zebra == 1) {
    float zLum = luminance(clamp(color, 0.0, 1.0));
    if (zLum > 0.945) {
      float stripe = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.09 + u_time * 1.8));
      color = mix(color, vec3(0.96, 0.25, 0.25), stripe * 0.85);
    }
  }

  return clamp(color, 0.0, 1.0);
}

void main() {
  vec2 screenUv = v_texCoord;

  if (u_viewMode == 3) {
    vec2 srcUv = mapSourceUv(screenUv, false);
    gl_FragColor = vec4(sampleBase(srcUv), 1.0);
    return;
  }

  if (u_viewMode == 2) {
    vec2 srcUv = mapSourceUv(screenUv, true);
    gl_FragColor = vec4(applyEnhancementPipeline(srcUv, screenUv), 1.0);
    return;
  }

  if (u_viewMode == 1) {
    float divider = 0.5;
    float pxDist = abs(screenUv.x - divider) * u_resolution.x;
    if (pxDist < 1.2) {
      gl_FragColor = vec4(vec3(0.96, 0.65, 0.14), 1.0);
      return;
    }
    if (screenUv.x < divider) {
      vec2 subUv = vec2(screenUv.x * 2.0, screenUv.y);
      gl_FragColor = vec4(sampleBase(mapSourceUv(subUv, false)), 1.0);
    } else {
      vec2 subUv = vec2((screenUv.x - 0.5) * 2.0, screenUv.y);
      gl_FragColor = vec4(applyEnhancementPipeline(mapSourceUv(subUv, true), subUv), 1.0);
    }
    return;
  }

  // Split compare mode
  if (screenUv.x < u_splitPos) {
    gl_FragColor = vec4(sampleBase(mapSourceUv(screenUv, false)), 1.0);
  } else {
    gl_FragColor = vec4(applyEnhancementPipeline(mapSourceUv(screenUv, true), screenUv), 1.0);
  }
}
`;

export class WebGLVideoEnhancer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private ctx2d: CanvasRenderingContext2D | null = null;
  public readonly isWebGL: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl =
      (canvas.getContext("webgl2", {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: true,
      }) as WebGLRenderingContext | null) ||
      canvas.getContext("webgl", {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: true,
      });

    if (gl && this.initWebGL(gl)) {
      this.gl = gl;
      this.isWebGL = true;
    } else {
      this.ctx2d = canvas.getContext("2d");
      this.isWebGL = false;
    }
  }

  private compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private initWebGL(gl: WebGLRenderingContext): boolean {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return false;

    const program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return false;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1, 0, 1,
         1, -1, 1, 1,
        -1,  1, 0, 0,
        -1,  1, 0, 0,
         1, -1, 1, 1,
         1,  1, 1, 0,
      ]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    const texLoc = gl.getAttribLocation(program, "a_texCoord");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.program = program;
    this.texture = texture;

    const uniformNames = [
      "u_image",
      "u_texelSize",
      "u_resolution",
      "u_sourceSize",
      "u_sharpness",
      "u_denoise",
      "u_deblock",
      "u_clarity",
      "u_exposure",
      "u_contrast",
      "u_shadows",
      "u_highlights",
      "u_saturation",
      "u_vibrance",
      "u_temperature",
      "u_tint",
      "u_fade",
      "u_grain",
      "u_vignette",
      "u_lift",
      "u_gamma",
      "u_gain",
      "u_zebra",
      "u_rescueLevel",
      "u_chromaEnabled",
      "u_chromaKeyColor",
      "u_chromaSimilarity",
      "u_chromaSmoothness",
      "u_chromaBgMode",
      "u_bokehStrength",
      "u_bokehRadius",
      "u_filterId",
      "u_filterIntensity",
      "u_effectId",
      "u_effectIntensity",
      "u_effectSpeed",
      "u_rotation",
      "u_flipX",
      "u_flipY",
      "u_animScale",
      "u_animOffset",
      "u_animOpacity",
      "u_animBlur",
      "u_animRotate",
      "u_viewMode",
      "u_splitPos",
      "u_simLowQ",
      "u_time",
      "u_zoom",
      "u_pan",
    ];
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    return true;
  }

  public render(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    sourceWidth: number,
    sourceHeight: number,
    outputWidth: number,
    outputHeight: number,
    options: RenderOptions
  ): void {
    if (this.canvas.width !== outputWidth || this.canvas.height !== outputHeight) {
      this.canvas.width = outputWidth;
      this.canvas.height = outputHeight;
    }

    const edit = options.editConfig ?? DEFAULT_EDIT_CONFIG;
    const tSec = options.timeSec ?? 0;
    const durSec = options.clipDuration ?? 12;
    const anim = computeAnimationState(edit, tSec, durSec);

    if (this.gl && this.program && this.texture) {
      const gl = this.gl;
      gl.viewport(0, 0, outputWidth, outputHeight);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

      gl.uniform1i(this.uniforms.u_image, 0);
      gl.uniform2f(this.uniforms.u_texelSize, 1 / Math.max(1, sourceWidth), 1 / Math.max(1, sourceHeight));
      gl.uniform2f(this.uniforms.u_resolution, outputWidth, outputHeight);
      gl.uniform2f(this.uniforms.u_sourceSize, sourceWidth, sourceHeight);

      const s = options.settings;
      gl.uniform1f(this.uniforms.u_sharpness, s.sharpness);
      gl.uniform1f(this.uniforms.u_denoise, s.denoise);
      gl.uniform1f(this.uniforms.u_deblock, s.deblock);
      gl.uniform1f(this.uniforms.u_clarity, s.clarity);
      gl.uniform1f(this.uniforms.u_exposure, s.exposure);
      gl.uniform1f(this.uniforms.u_contrast, s.contrast);
      gl.uniform1f(this.uniforms.u_shadows, s.shadows);
      gl.uniform1f(this.uniforms.u_highlights, s.highlights);
      gl.uniform1f(this.uniforms.u_saturation, s.saturation);
      gl.uniform1f(this.uniforms.u_vibrance, s.vibrance);
      gl.uniform1f(this.uniforms.u_temperature, s.temperature);
      gl.uniform1f(this.uniforms.u_tint, s.tint ?? 0);
      gl.uniform1f(this.uniforms.u_fade, s.fade ?? 0);
      gl.uniform1f(this.uniforms.u_grain, s.grain ?? 0);
      gl.uniform1f(this.uniforms.u_vignette, s.vignette ?? 0);
      gl.uniform2f(this.uniforms.u_lift, s.lift?.x ?? 0, s.lift?.y ?? 0);
      gl.uniform2f(this.uniforms.u_gamma, s.gamma?.x ?? 0, s.gamma?.y ?? 0);
      gl.uniform2f(this.uniforms.u_gain, s.gain?.x ?? 0, s.gain?.y ?? 0);
      gl.uniform1i(this.uniforms.u_zebra, edit.zebraWarning ? 1 : 0);
      gl.uniform1i(this.uniforms.u_rescueLevel, edit.rescueLevel ?? 1);

      // Chroma key hex -> RGB normalized
      const hex = (edit.chromaKey?.keyColor || "#00b140").replace("#", "");
      const kr = parseInt(hex.slice(0, 2), 16) / 255 || 0;
      const kg = parseInt(hex.slice(2, 4), 16) / 255 || 0.7;
      const kb = parseInt(hex.slice(4, 6), 16) / 255 || 0.25;
      const bgMode =
        edit.chromaKey?.background === "sunset"
          ? 1
          : edit.chromaKey?.background === "clean-white"
            ? 2
            : edit.chromaKey?.background === "neon-blue"
              ? 3
              : 0;

      gl.uniform1i(this.uniforms.u_chromaEnabled, edit.chromaKey?.enabled ? 1 : 0);
      gl.uniform3f(this.uniforms.u_chromaKeyColor, kr, kg, kb);
      gl.uniform1f(this.uniforms.u_chromaSimilarity, (edit.chromaKey?.similarity ?? 34) / 100);
      gl.uniform1f(this.uniforms.u_chromaSmoothness, (edit.chromaKey?.smoothness ?? 18) / 100);
      gl.uniform1i(this.uniforms.u_chromaBgMode, bgMode);
      gl.uniform1f(this.uniforms.u_bokehStrength, edit.tiltShift?.strength ?? 0);
      gl.uniform1f(this.uniforms.u_bokehRadius, (edit.tiltShift?.focusRadius ?? 48) / 100);

      gl.uniform1i(this.uniforms.u_filterId, getFilterIndex(edit.filterId));
      gl.uniform1f(this.uniforms.u_filterIntensity, edit.filterIntensity);
      gl.uniform1i(this.uniforms.u_effectId, getEffectIndex(edit.effectId));
      gl.uniform1f(this.uniforms.u_effectIntensity, edit.effectIntensity);
      gl.uniform1f(this.uniforms.u_effectSpeed, edit.effectSpeed);

      gl.uniform1f(this.uniforms.u_rotation, (edit.rotation * Math.PI) / 180);
      gl.uniform1f(this.uniforms.u_flipX, edit.flipX ? 1 : 0);
      gl.uniform1f(this.uniforms.u_flipY, edit.flipY ? 1 : 0);
      gl.uniform1f(this.uniforms.u_animScale, anim.scale);
      gl.uniform2f(this.uniforms.u_animOffset, anim.offsetX, anim.offsetY);
      gl.uniform1f(this.uniforms.u_animOpacity, anim.opacity);
      gl.uniform1f(this.uniforms.u_animBlur, anim.blur);
      gl.uniform1f(this.uniforms.u_animRotate, anim.rotate);

      const modeInt =
        options.viewMode === "split"
          ? 0
          : options.viewMode === "side-by-side"
            ? 1
            : options.viewMode === "enhanced"
              ? 2
              : 3;

      gl.uniform1i(this.uniforms.u_viewMode, modeInt);
      gl.uniform1f(this.uniforms.u_splitPos, options.splitPos);
      gl.uniform1i(this.uniforms.u_simLowQ, options.simulateLowQualitySource ? 1 : 0);
      gl.uniform1f(this.uniforms.u_time, tSec);
      gl.uniform1f(this.uniforms.u_zoom, options.zoom ?? 1);
      gl.uniform2f(this.uniforms.u_pan, options.panX ?? 0, options.panY ?? 0);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return;
    }

    if (this.ctx2d) {
      const ctx = this.ctx2d;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const s = options.settings;
      ctx.filter =
        options.viewMode === "original"
          ? "none"
          : `brightness(${100 + s.exposure * 0.7}%) contrast(${100 + s.contrast * 0.8}%) saturate(${100 + s.saturation}%)`;
      ctx.drawImage(source, 0, 0, outputWidth, outputHeight);
      ctx.restore();
    }
  }

  public dispose(): void {
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl = null;
      this.program = null;
      this.texture = null;
    }
  }
}
