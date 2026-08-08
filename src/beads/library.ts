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

export interface BeadTemplate {
  id: string;
  name: string;
  /** Drives the picker swatch and, for gold and glass, the material tint. */
  color: string;
  swatch?: string;
  geometry: BeadGeometrySpec;
  finish: BeadFinish;
  /** Hangs from the wire on a bail instead of being threaded onto it. */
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

export const BEAD_LIBRARY: BeadTemplate[] = [
  {
    id: 'green-seed',
    name: 'Lime Glass Seed',
    color: '#b7d43c',
    swatch: 'radial-gradient(circle at 32% 28%, #e6f5a0, #b7d43c 45%, #6f8a1c)',
    geometry: { kind: 'rondelle', radius: 0.185, height: 0.125, hole: 0.075, chamfer: 0.03 },
    finish: 'glass',
    glass: { transmission: 0.55, thickness: 0.28, roughness: 0.08, attenuationColor: '#8fbb2a', attenuationDistance: 0.4 },
  },
  {
    id: 'white-seed',
    name: 'Milk Glass Seed',
    color: '#f2ece2',
    swatch: 'radial-gradient(circle at 32% 28%, #ffffff, #f2ece2 45%, #bdb3a4)',
    geometry: { kind: 'rondelle', radius: 0.185, height: 0.125, hole: 0.075, chamfer: 0.03 },
    finish: 'glass',
    glass: { transmission: 0.32, thickness: 0.35, roughness: 0.12, attenuationColor: '#efe6d6', attenuationDistance: 0.5 },
  },
  {
    id: 'cream-seed',
    name: 'Cream Glass Seed',
    color: '#e8d7b4',
    swatch: 'radial-gradient(circle at 32% 28%, #fbf1d9, #e8d7b4 45%, #a8956d)',
    geometry: { kind: 'rondelle', radius: 0.185, height: 0.125, hole: 0.075, chamfer: 0.03 },
    finish: 'glass',
    glass: { transmission: 0.3, thickness: 0.35, roughness: 0.14, attenuationColor: '#dcc79b', attenuationDistance: 0.5 },
  },
  {
    id: 'gold-rondelle',
    name: 'Gold Rondelle',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #f0c14b 42%, #9a6b13)',
    geometry: { kind: 'rondelle', radius: 0.155, height: 0.105, hole: 0.072, chamfer: 0.03 },
    finish: 'gold',
    metal: { roughness: 0.14 },
  },
  {
    id: 'gold-double',
    name: 'Gold Double Bead',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #eebf4a 42%, #9a6b13)',
    geometry: { kind: 'grooved', radius: 0.115, height: 0.155, hole: 0.05, lobes: 2, groove: 0.3, chamfer: 0.022 },
    finish: 'gold',
    metal: { roughness: 0.13 },
  },
  {
    id: 'gold-tube',
    name: 'Gold Tube',
    color: '#f0c14b',
    swatch: 'linear-gradient(150deg, #fff6d4, #f0c14b 45%, #9a6b13)',
    geometry: { kind: 'barrel', radius: 0.095, height: 0.135, hole: 0.045, chamfer: 0.03 },
    finish: 'gold',
    metal: { roughness: 0.12 },
  },
  {
    id: 'gold-crimp',
    name: 'Gold Crimp',
    color: '#eec24f',
    swatch: 'linear-gradient(150deg, #fff2c9, #eec24f 45%, #8f6310)',
    geometry: { kind: 'barrel', radius: 0.062, height: 0.055, hole: 0.032, chamfer: 0.016 },
    finish: 'gold',
    metal: { roughness: 0.16 },
  },
  {
    id: 'gold-ring',
    name: 'Gold Jump Ring',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 50% 50%, #1a1a1a 26%, #f0c14b 30%, #fff6d4 45%, #9a6b13)',
    geometry: { kind: 'ring', radius: 0.115, tube: 0.038 },
    finish: 'gold',
    metal: { roughness: 0.1 },
  },
  {
    id: 'peach-stone',
    name: 'Sunstone',
    color: '#e6a98e',
    swatch: 'radial-gradient(circle at 32% 28%, #ffd9c4, #e6a98e 48%, #a8664c)',
    geometry: { kind: 'rondelle', radius: 0.3, height: 0.285, hole: 0.05, chamfer: 0.035, profileSteps: 26 },
    finish: 'stone',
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
    charm: true,
    metal: { roughness: 0.11 },
  },
];

export const findBead = (id: string): BeadTemplate =>
  BEAD_LIBRARY.find((b) => b.id === id) ?? BEAD_LIBRARY[0];
