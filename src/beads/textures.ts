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

/**
 * The view-dependent effects that make a stone bead worth choosing. None of
 * them is a roughness problem, and none can be painted into a colour map: what
 * they have in common is that they appear and vanish as the bead turns.
 */
export type StoneOptic =
  /** Labradorite's blue flash, from interference in broad cleavage lamellae. */
  | 'labradorescence'
  /** Tiger eye's cat's-eye band, from parallel fibrous inclusions. */
  | 'chatoyancy'
  /** Sunstone's copper glints, from tiny metallic platelets catching light one at a time. */
  | 'aventurescence';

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
  optic?: StoneOptic;
}

export interface StoneTextures {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  /**
   * Mutually exclusive with `normalMap`, not by choice: three's
   * `normal_fragment_maps` selects one branch, so binding a normal map makes
   * the bump map dead code. A stone that needs fleck normals therefore carries
   * its surface relief inside the normal map instead.
   */
  bumpMap?: THREE.Texture;
  normalMap?: THREE.Texture;
  /** The flecks are metal; the matrix holding them is not. */
  metalnessMap?: THREE.Texture;
  /** R masks the iridescent patches, G varies the film thickness across them. */
  iridescenceMap?: THREE.Texture;
  /** RG is the fibre direction in tangent space, B the strength. */
  anisotropyMap?: THREE.Texture;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/** Deterministic per-stone sequence, so flecks land in the same place in every map. */
function rng(seed: number) {
  let state = seed * 9301 + 49297;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

/**
 * Height field to tangent-space normal, by central difference.
 *
 * Only used where a normal map is unavoidable. Elsewhere the bump map is kept,
 * because it costs one channel instead of three.
 */
function heightToNormal(height: Float32Array, strength: number) {
  const el = canvas();
  const ctx = el.getContext('2d')!;
  const out = ctx.createImageData(SIZE, SIZE);
  const at = (x: number, y: number) => height[wrap(y, SIZE) * SIZE + wrap(x, SIZE)];

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * SIZE + x) * 4;
      out.data[i] = (-dx / len) * 127.5 + 127.5;
      out.data[i + 1] = (-dy / len) * 127.5 + 127.5;
      out.data[i + 2] = (1 / len) * 127.5 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return { el, ctx };
}

/**
 * Broad, roughly parallel lamellae with soft edges — the twinned planes light
 * interferes in. Thresholding rather than shading the noise is deliberate:
 * labradorite flashes in discrete sheets that light up together, not in a
 * gradient.
 */
function buildLabradorescence(seed: number) {
  const el = canvas();
  const ctx = el.getContext('2d')!;
  const out = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const i = (y * SIZE + x) * 4;
      // Stretched across V so the sheets read as planes cutting the stone.
      const lamellae = fbm(u, v, seed, 3, 4, 0.3);
      out.data[i] = smoothstep(0.46, 0.62, lamellae) * 255;
      // Film thickness varies per sheet, which is why one flashes blue and its
      // neighbour green from the same angle.
      out.data[i + 1] = fbm(u, v, seed + 31, 2, 7) * 255;
      out.data[i + 2] = 0;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return toTexture(el, false);
}

/**
 * A single fibre direction with strength varying along it. The band is not
 * painted: an anisotropic highlight perpendicular to the fibres is what a
 * cat's eye *is*, so it forms on its own and slides as the bead turns.
 */
function buildChatoyancy(seed: number) {
  const el = canvas();
  const ctx = el.getContext('2d')!;
  const out = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      // Heavily stretched noise: fibres, not mottle.
      const fibre = fbm(x / SIZE, y / SIZE, seed, 3, 22, 0.06);
      // Direction (1, 0) in tangent space, encoded around 0.5.
      out.data[i] = 255;
      out.data[i + 1] = 128;
      out.data[i + 2] = (0.55 + 0.45 * fibre) * 255;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return toTexture(el, false);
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
  // Kept at full precision alongside the 8-bit bump canvas, because
  // aventurescence has to differentiate it into a normal map afterwards.
  const height = new Float32Array(SIZE * SIZE);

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
      const b = THREE.MathUtils.clamp(veins * 0.45 + micro * 0.55, 0, 1);
      height[y * SIZE + x] = b;
      bumpData.data[i] = bumpData.data[i + 1] = bumpData.data[i + 2] = b * 255;
      bumpData.data[i + 3] = 255;
    }
  }

  colorCtx.putImageData(colorData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);

  // Aventurescent flecks are metallic platelets, each sitting at its own angle.
  // That tilt is the entire effect: it decides which few flecks are aimed at a
  // light from where you happen to be standing, so they fire one at a time as
  // the bead turns. Painting them into the colour map, as this did before, gives
  // bright dots that sit there — the one thing real sunstone never does.
  const sparkle = spec.optic === 'aventurescence';
  const normal = sparkle ? heightToNormal(height, 2.2) : null;
  const metalEl = sparkle ? canvas() : null;
  const metalCtx = metalEl?.getContext('2d') ?? null;
  if (metalCtx) {
    metalCtx.fillStyle = '#000000';
    metalCtx.fillRect(0, 0, SIZE, SIZE);
  }

  if (spec.speck) {
    // Inclusions are both lighter and glossier than the matrix.
    const next = rng(spec.seed);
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

      if (normal && metalCtx) {
        const angle = next() * Math.PI * 2;
        // Shallow. A steeply tilted platelet is aimed away from every light at
        // once, so a wide range leaves most flecks reading as dark specks
        // instead of glints — the tilt only has to be enough that they do not
        // all fire together.
        const tilt = 0.12 + next() * 0.3;
        const nz = Math.sqrt(Math.max(1 - tilt * tilt, 0.0001));
        const enc = (n: number) => Math.round(n * 127.5 + 127.5);
        normal.ctx.fillStyle = `rgb(${enc(Math.cos(angle) * tilt)},${enc(
          Math.sin(angle) * tilt
        )},${enc(nz)})`;
        normal.ctx.beginPath();
        normal.ctx.arc(x, y, r, 0, Math.PI * 2);
        normal.ctx.fill();

        metalCtx.fillStyle = '#ffffff';
        metalCtx.beginPath();
        metalCtx.arc(x, y, r, 0, Math.PI * 2);
        metalCtx.fill();
      }
    }
    colorCtx.globalAlpha = 1;
    roughCtx.globalAlpha = 1;
  }

  const result: StoneTextures = {
    map: toTexture(colorEl, true),
    roughnessMap: toTexture(roughEl, false),
    // One or the other, never both — three would ignore the bump map anyway.
    ...(normal
      ? { normalMap: toTexture(normal.el, false) }
      : { bumpMap: toTexture(bumpEl, false) }),
    ...(metalEl ? { metalnessMap: toTexture(metalEl, false) } : {}),
    ...(spec.optic === 'labradorescence'
      ? { iridescenceMap: buildLabradorescence(spec.seed) }
      : {}),
    ...(spec.optic === 'chatoyancy' ? { anisotropyMap: buildChatoyancy(spec.seed) } : {}),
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
