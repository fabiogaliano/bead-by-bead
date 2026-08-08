import type { StoneTextureSpec } from './textures';

export type BeadGeometrySpec =
  /** Oblate or spherical drilled bead. `height` is the semi-extent along the hole axis. */
  | { kind: 'rondelle'; radius: number; height: number; hole: number; chamfer?: number; segments?: number; profileSteps?: number }
  /** Straight-walled tube with rolled ends. */
  | { kind: 'barrel'; radius: number; height: number; hole: number; chamfer?: number; segments?: number }
  /** Stacked lobes separated by a waist; `groove` is the waist depth as a fraction of radius. */
  | { kind: 'grooved'; radius: number; height: number; hole: number; lobes: number; groove: number; chamfer?: number; segments?: number; profileSteps?: number }
  | { kind: 'ring'; radius: number; tube: number; segments?: number; tubeSegments?: number }
  | { kind: 'heart'; size: number; depth: number };

export type BeadFinish = 'gold' | 'glass' | 'stone';

/**
 * The vocabulary a maker already uses `D7`. Grouping the gallery by role is what
 * lets her browse without knowing the name of the bead she is after.
 */
export type BeadRole = 'seed' | 'spacer' | 'focal' | 'charm';

/**
 * A closed list, deliberately wider than the current 12 beads. A controlled
 * vocabulary keeps two beads of the same colour from landing in two buckets,
 * which is the failure that makes a colour filter useless. Only the families
 * actually present are ever offered as chips, so the unused entries cost nothing.
 */
export type ColorFamily =
  | 'gold' | 'silver' | 'white' | 'cream' | 'grey' | 'black'
  | 'peach' | 'pink' | 'red' | 'orange' | 'yellow'
  | 'green' | 'blue' | 'purple' | 'brown' | 'clear';

export interface BeadTemplate {
  id: string;
  name: string;
  /** Drives the picker swatch and, for gold and glass, the material tint. */
  color: string;
  swatch?: string;
  geometry: BeadGeometrySpec;
  finish: BeadFinish;
  role: BeadRole;
  colorFamily: ColorFamily;
  /**
   * Hangs from the wire on a bail instead of being threaded onto it. Kept apart
   * from `role: 'charm'` on purpose: this one changes how the bead is built, the
   * role only says which shelf it browses under. They coincide today and need
   * not tomorrow — a threaded focal drop is a charm to a maker and not to the solver.
   */
  charm?: boolean;
  /** Low-poly lathe plus flat shading, for cut stones. */
  faceted?: boolean;
  glass?: {
    transmission: number;
    thickness: number;
    roughness: number;
    attenuationColor?: string;
    attenuationDistance?: number;
  };
  stone?: StoneTextureSpec & {
    /** Light bleeding through the stone, as in moonstone. */
    translucency?: number;
    sheenColor?: string;
    clearcoat?: number;
  };
  metal?: { roughness?: number };
}

/**
 * The beads that ship with the app `D6`. Typed data in the repo, so a new one
 * arrives with an app update and needs no migration. Custom and AI-made beads
 * live in IndexedDB and are merged onto this list at read time by `registry.ts`
 * — which is why this is no longer called the library. The library is the sum.
 */
export const BUILTIN_BEADS: BeadTemplate[] = [
  {
    id: 'green-seed',
    name: 'Lime Glass Seed',
    color: '#b7d43c',
    swatch: 'radial-gradient(circle at 32% 28%, #e6f5a0, #b7d43c 45%, #6f8a1c)',
    geometry: { kind: 'rondelle', radius: 0.185, height: 0.125, hole: 0.075, chamfer: 0.03 },
    finish: 'glass',
    role: 'seed',
    colorFamily: 'green',
    glass: { transmission: 0.55, thickness: 0.28, roughness: 0.08, attenuationColor: '#8fbb2a', attenuationDistance: 0.4 },
  },
  {
    id: 'white-seed',
    name: 'Milk Glass Seed',
    color: '#f2ece2',
    swatch: 'radial-gradient(circle at 32% 28%, #ffffff, #f2ece2 45%, #bdb3a4)',
    geometry: { kind: 'rondelle', radius: 0.185, height: 0.125, hole: 0.075, chamfer: 0.03 },
    finish: 'glass',
    role: 'seed',
    colorFamily: 'white',
    glass: { transmission: 0.32, thickness: 0.35, roughness: 0.12, attenuationColor: '#efe6d6', attenuationDistance: 0.5 },
  },
  {
    id: 'gold-rondelle',
    name: 'Gold Rondelle',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #f0c14b 42%, #9a6b13)',
    geometry: { kind: 'rondelle', radius: 0.155, height: 0.105, hole: 0.072, chamfer: 0.03 },
    finish: 'gold',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.14 },
  },
  {
    id: 'gold-double',
    name: 'Gold Double Bead',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #eebf4a 42%, #9a6b13)',
    geometry: { kind: 'grooved', radius: 0.115, height: 0.155, hole: 0.05, lobes: 2, groove: 0.3, chamfer: 0.022 },
    finish: 'gold',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.13 },
  },
  {
    id: 'gold-tube',
    name: 'Gold Tube',
    color: '#f0c14b',
    swatch: 'linear-gradient(150deg, #fff6d4, #f0c14b 45%, #9a6b13)',
    geometry: { kind: 'barrel', radius: 0.095, height: 0.135, hole: 0.045, chamfer: 0.03 },
    finish: 'gold',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.12 },
  },
  {
    id: 'gold-ring',
    name: 'Gold Jump Ring',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 50% 50%, #1a1a1a 26%, #f0c14b 30%, #fff6d4 45%, #9a6b13)',
    geometry: { kind: 'ring', radius: 0.115, tube: 0.038 },
    finish: 'gold',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.1 },
  },
  {
    id: 'peach-stone',
    name: 'Sunstone',
    color: '#e6a98e',
    swatch: 'radial-gradient(circle at 32% 28%, #ffd9c4, #e6a98e 48%, #a8664c)',
    geometry: { kind: 'rondelle', radius: 0.3, height: 0.285, hole: 0.05, chamfer: 0.035, profileSteps: 26 },
    finish: 'stone',
    role: 'focal',
    colorFamily: 'peach',
    stone: {
      base: '#e9b198',
      secondary: '#c97f61',
      speck: '#ffcf9e',
      speckCount: 260,
      seed: 3,
      roughness: [0.18, 0.5],
      clearcoat: 0.55,
    },
  },
  {
    id: 'moonstone',
    name: 'Moonstone',
    color: '#ece5d6',
    swatch: 'radial-gradient(circle at 32% 28%, #ffffff, #ece5d6 48%, #b3a894)',
    geometry: { kind: 'rondelle', radius: 0.325, height: 0.31, hole: 0.05, chamfer: 0.035, profileSteps: 26 },
    finish: 'stone',
    role: 'focal',
    colorFamily: 'white',
    stone: {
      base: '#f1ebdd',
      secondary: '#cfc4ac',
      seed: 11,
      grain: 0.6,
      roughness: [0.12, 0.42],
      translucency: 0.28,
      sheenColor: '#bcd4ff',
      clearcoat: 0.7,
    },
  },
  {
    id: 'faceted-quartz',
    name: 'Faceted Quartz',
    color: '#e4ded0',
    swatch: 'conic-gradient(from 20deg, #ffffff, #d8d0bd, #ffffff, #cbc2ad, #ffffff)',
    geometry: { kind: 'rondelle', radius: 0.29, height: 0.255, hole: 0.05, chamfer: 0.03, segments: 14, profileSteps: 7 },
    finish: 'stone',
    role: 'focal',
    colorFamily: 'white',
    faceted: true,
    stone: {
      base: '#f4efe3',
      secondary: '#d5cbb6',
      seed: 21,
      grain: 0.4,
      roughness: [0.08, 0.28],
      translucency: 0.35,
      sheenColor: '#dfe9ff',
      clearcoat: 0.8,
    },
  },
  {
    id: 'gold-heart',
    name: 'Gold Heart Charm',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 34% 26%, #fff6d4, #f0c14b 45%, #96670f)',
    geometry: { kind: 'heart', size: 0.16, depth: 0.13 },
    finish: 'gold',
    role: 'charm',
    colorFamily: 'gold',
    charm: true,
    metal: { roughness: 0.11 },
  },
];
