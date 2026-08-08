import * as THREE from 'three';

/**
 * Procedural surface detail. Beads are lathed, so U wraps all the way around
 * the bead — the noise lattice is wrapped at the same period to keep the seam
 * invisible.
 */

const SIZE = 256;

function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (a: number, n: number) => ((a % n) + n) % n;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function valueNoise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const x0 = wrap(xi, period);
  const x1 = wrap(xi + 1, period);
  const y0 = wrap(yi, period);
  const y1 = wrap(yi + 1, period);
  const top = mix(hash2(x0, y0, seed), hash2(x1, y0, seed), u);
  const bottom = mix(hash2(x0, y1, seed), hash2(x1, y1, seed), u);
  return mix(top, bottom, v);
}

function fbm(u: number, v: number, seed: number, octaves: number, basePeriod: number, stretch = 1) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(u * period, v * period * stretch, period, seed + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function canvas() {
  const el = document.createElement('canvas');
  el.width = SIZE;
  el.height = SIZE;
  return el;
}

function toTexture(el: HTMLCanvasElement, srgb: boolean) {
  const tex = new THREE.CanvasTexture(el);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Colour maps are authored in sRGB, so the raw hex bytes go straight to canvas. */
const rgb = (hex: string) => {
  const i = parseInt(hex.replace('#', ''), 16);
  return [(i >> 16) & 255, (i >> 8) & 255, i & 255] as const;
};

export interface StoneTextureSpec {
  base: string;
  secondary: string;
  seed: number;
  /** Bright mineral inclusions, as in sunstone. */
  speck?: string;
  speckCount?: number;
  grain?: number;
  /** Min/max of the baked roughness, before the material's own roughness factor. */
  roughness: [number, number];
}

export interface StoneTextures {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  bumpMap: THREE.Texture;
}

const stoneCache = new Map<string, StoneTextures>();

export function getStoneTextures(key: string, spec: StoneTextureSpec): StoneTextures {
  const cached = stoneCache.get(key);
  if (cached) return cached;

  const colorEl = canvas();
  const roughEl = canvas();
  const bumpEl = canvas();
  const colorCtx = colorEl.getContext('2d')!;
  const roughCtx = roughEl.getContext('2d')!;
  const bumpCtx = bumpEl.getContext('2d')!;

  const [br, bg, bb] = rgb(spec.base);
  const [sr, sg, sb] = rgb(spec.secondary);
  const grain = spec.grain ?? 1;

  const colorData = colorCtx.createImageData(SIZE, SIZE);
  const roughData = roughCtx.createImageData(SIZE, SIZE);
  const bumpData = bumpCtx.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const i = (y * SIZE + x) * 4;

      // Broad veining plus a finer mottle, the way a polished stone reads.
      const veins = fbm(u, v, spec.seed, 4, 3);
      const mottle = fbm(u, v, spec.seed + 7, 3, 9);
      const t = THREE.MathUtils.clamp(veins * 0.7 + mottle * 0.3, 0, 1);

      colorData.data[i] = mix(br, sr, t);
      colorData.data[i + 1] = mix(bg, sg, t);
      colorData.data[i + 2] = mix(bb, sb, t);
      colorData.data[i + 3] = 255;

      const r = mix(spec.roughness[0], spec.roughness[1], mottle) * 255;
      roughData.data[i] = roughData.data[i + 1] = roughData.data[i + 2] = r;
      roughData.data[i + 3] = 255;

      const micro = fbm(u, v, spec.seed + 13, 3, 24) * grain;
      const b = THREE.MathUtils.clamp(veins * 0.45 + micro * 0.55, 0, 1) * 255;
      bumpData.data[i] = bumpData.data[i + 1] = bumpData.data[i + 2] = b;
      bumpData.data[i + 3] = 255;
    }
  }

  colorCtx.putImageData(colorData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);

  if (spec.speck) {
    // Inclusions are both lighter and glossier than the matrix.
    let rnd = spec.seed * 9301 + 49297;
    const next = () => {
      rnd = (rnd * 9301 + 49297) % 233280;
      return rnd / 233280;
    };
    const count = spec.speckCount ?? 220;
    for (let i = 0; i < count; i++) {
      const x = next() * SIZE;
      const y = next() * SIZE;
      const r = 0.6 + next() * 2.2;
      const a = 0.25 + next() * 0.5;
      colorCtx.globalAlpha = a;
      colorCtx.fillStyle = spec.speck;
      colorCtx.beginPath();
      colorCtx.arc(x, y, r, 0, Math.PI * 2);
      colorCtx.fill();

      roughCtx.globalAlpha = a * 0.8;
      roughCtx.fillStyle = '#2a2a2a';
      roughCtx.beginPath();
      roughCtx.arc(x, y, r, 0, Math.PI * 2);
      roughCtx.fill();
    }
    colorCtx.globalAlpha = 1;
    roughCtx.globalAlpha = 1;
  }

  const result: StoneTextures = {
    map: toTexture(colorEl, true),
    roughnessMap: toTexture(roughEl, false),
    bumpMap: toTexture(bumpEl, false),
  };
  stoneCache.set(key, result);
  return result;
}

let goldRoughness: THREE.Texture | null = null;

/**
 * Fine circumferential scratches. Perfectly uniform roughness is what makes CG
 * metal look like plastic; this breaks the softbox reflections up just enough.
 */
export function getMetalRoughnessMap(): THREE.Texture {
  if (goldRoughness) return goldRoughness;
  const el = canvas();
  const ctx = el.getContext('2d')!;
  const data = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      // Stretched along V so the noise reads as tooling marks around the bead.
      const n = fbm(x / SIZE, y / SIZE, 5, 3, 16, 0.12);
      const value = mix(0.5, 1, n) * 255;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  goldRoughness = toTexture(el, false);
  return goldRoughness;
}
