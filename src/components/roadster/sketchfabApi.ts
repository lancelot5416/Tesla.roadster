/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SketchfabChannel {
  enable?: boolean;
  color?: [number, number, number];
  factor?: number;
  texture?: unknown;
  [key: string]: unknown;
}

export interface SketchfabMaterial {
  id: string;
  name: string;
  stateSetID?: number;
  channels: {
    AlbedoPBR?: SketchfabChannel;
    DiffusePBR?: SketchfabChannel;
    DiffuseColor?: SketchfabChannel;
    MetalnessPBR?: SketchfabChannel;
    RoughnessPBR?: SketchfabChannel;
    SpecularPBR?: SketchfabChannel;
    SpecularColor?: SketchfabChannel;
    ClearCoat?: SketchfabChannel;
    ClearCoatRoughness?: SketchfabChannel;
    ClearCoatTint?: SketchfabChannel;
    Opacity?: SketchfabChannel;
    EmitColor?: SketchfabChannel;
    [key: string]: SketchfabChannel | undefined;
  };
  [key: string]: unknown;
}

export interface SketchfabViewerApi {
  start: (cb?: () => void) => void;
  addEventListener: (event: string, cb: () => void) => void;
  removeEventListener: (event: string, cb: () => void) => void;
  getMaterialList: (cb: (err: unknown, materials: SketchfabMaterial[]) => void) => void;
  setMaterial: (material: SketchfabMaterial, cb?: (err?: unknown) => void) => void;
}

export interface SketchfabClientInstance {
  init: (
    uid: string,
    options: {
      autostart?: number;
      preload?: number;
      ui_theme?: 'dark' | 'default';
      success: (api: SketchfabViewerApi) => void;
      error: (err?: unknown) => void;
      [key: string]: unknown;
    }
  ) => void;
}

export type SketchfabConstructor = new (
  versionOrTarget: string | HTMLIFrameElement,
  target?: HTMLIFrameElement
) => SketchfabClientInstance;

declare global {
  interface Window {
    Sketchfab?: SketchfabConstructor;
  }
}

const SKETCHFAB_SDK_URL = 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';

let sdkPromise: Promise<SketchfabConstructor> | null = null;

export function loadSketchfabSdk(): Promise<SketchfabConstructor> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.Sketchfab) {
    return Promise.resolve(window.Sketchfab);
  }
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise<SketchfabConstructor>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SKETCHFAB_SDK_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.Sketchfab) resolve(window.Sketchfab);
        else reject(new Error('Sketchfab SDK loaded without global constructor'));
      });
      existing.addEventListener('error', () => {
        sdkPromise = null;
        reject(new Error('Failed to load Sketchfab Viewer API'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = SKETCHFAB_SDK_URL;
    script.async = true;
    script.onload = () => {
      if (window.Sketchfab) {
        resolve(window.Sketchfab);
      } else {
        sdkPromise = null;
        reject(new Error('Sketchfab SDK loaded without global constructor'));
      }
    };
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('Failed to load Sketchfab Viewer API'));
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function hexToLinearRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

export function hexToSrgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  return [
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255,
  ];
}

const EXCLUDE_MATERIAL_RE =
  /(tire|tyre|rubber|wheel|rim|alloy|chrome|glass|window|windshield|windscreen|interior|seat|leather|dash|carpet|fabric|steering|emblem|badge|logo|plate|license|light|lamp|headlight|taillight|brakelight|rearlight|signal|indicator|caliper|brake|disc|rotor|carbon|grille|grill|mesh|vent|diffuser|exhaust|thruster|matte|chassis|underbody|floor|shadow|stitch|screw|bolt|mirror_glass|rearview|reflector|turn|fog|drl|led)/i;

const PAINT_NAME_RE =
  /(car.?paint|paint|car.?body|body|kuzov|kraska|lacquer|clear.?coat|exterior|shell|bonnet|hood|fender|bumper|door)/i;

function getChannelColor(mat: SketchfabMaterial): [number, number, number] | null {
  const ch = mat.channels;
  if (ch.AlbedoPBR?.enable !== false && ch.AlbedoPBR?.color) return ch.AlbedoPBR.color;
  if (ch.DiffusePBR?.enable !== false && ch.DiffusePBR?.color) return ch.DiffusePBR.color;
  if (ch.DiffuseColor?.enable !== false && ch.DiffuseColor?.color) return ch.DiffuseColor.color;
  return null;
}

function isPredominantlyRed(rgb: [number, number, number] | null): boolean {
  if (!rgb) return false;
  const [r, g, b] = rgb;
  return r > 0.08 && r > g * 1.55 && r > b * 1.55;
}

function isTransparentMaterial(mat: SketchfabMaterial): boolean {
  const op = mat.channels?.Opacity;
  if (!op || !op.enable) return false;
  return typeof op.factor === 'number' && op.factor < 0.92;
}

function isEmissiveMaterial(mat: SketchfabMaterial): boolean {
  const emit = mat.channels?.EmitColor;
  if (!emit || !emit.enable) return false;
  const factor = typeof emit.factor === 'number' ? emit.factor : 1;
  if (factor <= 0.08) return false;
  const c = emit.color;
  if (!c) return false;
  return Math.max(c[0], c[1], c[2]) > 0.08;
}

function hasClearCoat(mat: SketchfabMaterial): boolean {
  const cc = mat.channels?.ClearCoat;
  return Boolean(cc?.enable && (typeof cc.factor !== 'number' || cc.factor > 0.1));
}

export function findCarPaintMaterialIds(materials: SketchfabMaterial[]): string[] {
  const namedPaint = new Set<string>();
  const redOpaquePaint = new Set<string>();
  const clearCoatCandidates = new Set<string>();

  for (const mat of materials) {
    const name = mat.name || '';
    if (EXCLUDE_MATERIAL_RE.test(name)) continue;
    if (isTransparentMaterial(mat) || isEmissiveMaterial(mat)) continue;

    const baseColor = getChannelColor(mat);
    const isNamedPaint = PAINT_NAME_RE.test(name);
    const isRed = isPredominantlyRed(baseColor);

    if (isNamedPaint) {
      namedPaint.add(mat.id);
    }
    if (isRed) {
      redOpaquePaint.add(mat.id);
    }
    if (hasClearCoat(mat)) {
      clearCoatCandidates.add(mat.id);
    }
  }

  // Prefer explicit paint-named materials + any opaque predominantly-red non-excluded surfaces (e.g. mirror caps)
  if (namedPaint.size > 0) {
    return Array.from(new Set([...namedPaint, ...redOpaquePaint]));
  }
  if (redOpaquePaint.size > 0) {
    return Array.from(redOpaquePaint);
  }
  return Array.from(clearCoatCandidates);
}

export function cloneAndPaintMaterial(
  orig: SketchfabMaterial,
  hex: string
): SketchfabMaterial {
  const linearRgb = hexToLinearRgb(hex);
  const [sr, sg, sb] = hexToSrgbNorm(hex);
  const luma = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;

  const clonedChannels: SketchfabMaterial['channels'] = {};
  for (const key of Object.keys(orig.channels)) {
    const ch = orig.channels[key];
    if (ch && typeof ch === 'object') {
      clonedChannels[key] = {
        ...ch,
        color: ch.color ? ([...ch.color] as [number, number, number]) : undefined,
      };
    }
  }

  // Update primary base color channels and clear baked color texture override if present
  (['AlbedoPBR', 'DiffusePBR', 'DiffuseColor'] as const).forEach((channelKey) => {
    const ch = clonedChannels[channelKey];
    if (ch && ch.enable !== false) {
      ch.enable = true;
      ch.factor = 1;
      ch.color = [...linearRgb] as [number, number, number];
      if (ch.texture) {
        ch.texture = false;
      }
    }
  });

  // Neutralize any red clearcoat tint so white/cyan/blue remain true to swatch
  if (clonedChannels.ClearCoatTint?.enable) {
    clonedChannels.ClearCoatTint.color = [1, 1, 1];
    clonedChannels.ClearCoatTint.factor = 0;
  }

  // Neutralize predominantly red specular tint if present
  (['SpecularPBR', 'SpecularColor'] as const).forEach((specKey) => {
    const spec = clonedChannels[specKey];
    if (spec?.enable && spec.color && isPredominantlyRed(spec.color)) {
      spec.color = [0.88, 0.88, 0.9];
    }
  });

  // Prevent high-metalness base from turning Pearl White into dull silver or Solid Black into mirror chrome
  if (clonedChannels.MetalnessPBR?.enable && typeof clonedChannels.MetalnessPBR.factor === 'number') {
    if (luma > 0.8 && clonedChannels.MetalnessPBR.factor > 0.22) {
      clonedChannels.MetalnessPBR.factor = 0.18;
    } else if (luma < 0.12 && clonedChannels.MetalnessPBR.factor > 0.3) {
      clonedChannels.MetalnessPBR.factor = 0.24;
    }
  }

  return {
    ...orig,
    channels: clonedChannels,
  };
}
