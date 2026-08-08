import type { StoneTextureSpec } from './textures';

/**
 * Real beads span 6.7:1 — a 1.5mm seed against a 10mm focal. Rendered
 * literally, a seed bead is a few pixels: unpickable on the wire and invisible
 * in the palette. Rendered flat, the strand loses the big-focal-against-tiny-
 * seeds drama that is the whole look. So the range is compressed with a power
 * curve, which preserves ordering and relative reads while lifting the smallest
 * beads to a usable size. Spread lands at 3.5:1.
 *
 * Anchored so 6mm gives a 0.30 radius — the size the focals were already tuned
 * to by eye, which is the one number in here that was known to look right.
 */
export const mmDiameter = (mm: number) => 0.1712 * Math.pow(mm, 0.7);
export const mmRadius = (mm: number) => mmDiameter(mm) / 2;

/**
 * One bore for the whole library. Beads are not really drilled alike — the
 * sheets run 0.6mm to 1.6mm — but a maker picks thread that fits the tightest
 * bead on the strand, so the smallest bore is the one that matters and every
 * larger bead just carries more wall.
 *
 * Sized from the smallest bead on the sheets and it lands right across the
 * whole range: 0.39 of the radius on a 1.5mm seed against a real 0.40, and 0.11
 * on a 9mm focal against a real 0.11.
 */
export const BORE = 0.045;

export type BeadGeometrySpec =
  /**
   * Oblate or spherical drilled bead. `height` is the semi-extent along the
   * hole axis. `facets` swaps the smooth surface for flat facets with rounded
   * edges; `bevel` is the fraction of each facet's width given to the rounding.
   */
  | { kind: 'rondelle'; radius: number; height: number; hole: number; chamfer?: number; segments?: number; profileSteps?: number; facets?: number; bevel?: number }
  /** Faceted "crystal" bicone: straight tapers from a sharp equator to truncated tips. */
  | { kind: 'bicone'; radius: number; height: number; hole: number; chamfer?: number; facets?: number; bevel?: number }
  /** Petal / teardrop, threaded along its long axis. `taper` is the radius given up by the narrow end. */
  | { kind: 'teardrop'; radius: number; height: number; hole: number; taper?: number; chamfer?: number; segments?: number; profileSteps?: number }
  /** Straight-walled tube with rolled ends. */
  | { kind: 'barrel'; radius: number; height: number; hole: number; chamfer?: number; segments?: number }
  /** Stacked lobes separated by a waist; `groove` is the waist depth as a fraction of radius. */
  | { kind: 'grooved'; radius: number; height: number; hole: number; lobes: number; groove: number; chamfer?: number; segments?: number; profileSteps?: number }
  | { kind: 'ring'; radius: number; tube: number; segments?: number; tubeSegments?: number }
  | { kind: 'heart'; size: number; depth: number };

/**
 * Named for what the bead *is*, not what it imitates. Craft beads are almost
 * all molded acrylic wearing a finish — "crystal" bicones, "glass" seeds,
 * pearl lacquer over a plastic core, gold plating over plastic — and the
 * substrate is what decides how they render. See docs/tmp/bead-finish-taxonomy.md.
 */
export type BeadFinish =
  | 'acrylic-transparent'
  | 'acrylic-opaque'
  | 'pearl-coated'
  | 'metallized'
  | 'imitation-stone';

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
  /** See-through acrylic. The only family that earns real light transport. */
  transparent?: {
    transmission: number;
    thickness: number;
    roughness: number;
    attenuationColor?: string;
    attenuationDistance?: number;
  };
  /**
   * Opaque acrylic. `translucency` is the edge bleed that separates a plastic
   * bead from a ceramic one — light reaching thin walls and the bore — not real
   * transmission, which costs a scene render pass for nothing at bead scale.
   */
  opaque?: { roughness?: number; translucency?: number };
  /** Pearlescent lacquer over a plastic core, so the coat here is real. */
  pearl?: {
    roughness?: number;
    iridescence?: number;
    sheenColor?: string;
    translucency?: number;
  };
  stone?: StoneTextureSpec & {
    /** Light bleeding through the stone, as in moonstone. */
    translucency?: number;
    sheenColor?: string;
    clearcoat?: number;
  };
  metal?: { roughness?: number };
}

/** Finish names, and the `glass` blob, as they were before the acrylic taxonomy. */
const LEGACY_FINISH: Record<string, BeadFinish> = {
  gold: 'metallized',
  glass: 'acrylic-transparent',
  stone: 'imitation-stone',
};

/**
 * Custom beads are persisted to IndexedDB as whole templates `D6`, so templates
 * written against the old finish names are still on disk. Normalised at the
 * registry boundary rather than in the database: one place a legacy value can
 * survive, and it is the one every bead crosses on its way in.
 */
export function migrateTemplate(template: BeadTemplate): BeadTemplate {
  const legacy = template as BeadTemplate & { glass?: BeadTemplate['transparent'] };
  const mapped = LEGACY_FINISH[template.finish];
  if (!mapped && !legacy.glass) return template;

  const { glass, ...rest } = legacy;
  const transparent = rest.transparent ?? glass;
  return {
    ...rest,
    transparent,
    // A legacy `glass` bead carrying no transmission was milk glass, which the
    // sheets classify as opaque and which now has a family of its own.
    finish:
      mapped === 'acrylic-transparent' && !transparent?.transmission
        ? 'acrylic-opaque'
        : (mapped ?? template.finish),
  };
}

/**
 * The beads that ship with the app `D6`. Typed data in the repo, so a new one
 * arrives with an app update and needs no migration. Custom and AI-made beads
 * live in IndexedDB and are merged onto this list at read time by `registry.ts`,
 * so what the app shows is this plus hers.
 */
export const BEAD_LIBRARY: BeadTemplate[] = [
  {
    id: 'green-seed',
    name: 'Lime Acrylic Seed',
    color: '#b7d43c',
    swatch: 'radial-gradient(circle at 32% 28%, #e6f5a0, #b7d43c 45%, #6f8a1c)',
    // Sheet: 2.0 x 1.7mm.
    geometry: { kind: 'rondelle', radius: 0.139, height: 0.124, hole: BORE, chamfer: 0.022 },
    finish: 'acrylic-transparent',
    role: 'seed',
    colorFamily: 'green',
    transparent: { transmission: 0.55, thickness: 0.28, roughness: 0.08, attenuationColor: '#8fbb2a', attenuationDistance: 0.4 },
  },
  {
    id: 'white-seed',
    name: 'Milk White Seed',
    color: '#f2ece2',
    swatch: 'radial-gradient(circle at 32% 28%, #ffffff, #f2ece2 45%, #bdb3a4)',
    // Sheet: 1.5 x 1.2mm.
    geometry: { kind: 'rondelle', radius: 0.114, height: 0.097, hole: BORE, chamfer: 0.018 },
    finish: 'acrylic-opaque',
    role: 'seed',
    colorFamily: 'white',
    // The sheets classify this one as opaque. It carried transmission 0.32,
    // which is what made a milk bead read as a wet one.
    opaque: { roughness: 0.14, translucency: 0.14 },
  },
  {
    id: 'gold-rondelle',
    name: 'Gold Rondelle',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #f0c14b 42%, #9a6b13)',
    // Sheet: 1.6mm sphere.
    geometry: { kind: 'rondelle', radius: 0.119, height: 0.119, hole: BORE, chamfer: 0.022 },
    finish: 'metallized',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.14 },
  },
  {
    id: 'gold-double',
    name: 'Gold Double Bead',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 30% 25%, #fff6d4, #eebf4a 42%, #9a6b13)',
    geometry: { kind: 'grooved', radius: 0.115, height: 0.155, hole: BORE, lobes: 2, groove: 0.3, chamfer: 0.022 },
    finish: 'metallized',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.13 },
  },
  {
    id: 'gold-tube',
    name: 'Gold Tube',
    color: '#f0c14b',
    swatch: 'linear-gradient(150deg, #fff6d4, #f0c14b 45%, #9a6b13)',
    geometry: { kind: 'barrel', radius: 0.095, height: 0.135, hole: BORE, chamfer: 0.03 },
    finish: 'metallized',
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
    finish: 'metallized',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.1 },
  },
  {
    id: 'peach-stone',
    name: 'Sunstone',
    color: '#e6a98e',
    swatch: 'radial-gradient(circle at 32% 28%, #ffd9c4, #e6a98e 48%, #a8664c)',
    // Sheet: 8-10mm sphere, taken at 9.
    geometry: { kind: 'rondelle', radius: 0.399, height: 0.399, hole: BORE, chamfer: 0.045, profileSteps: 26 },
    finish: 'imitation-stone',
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
      optic: 'aventurescence',
    },
  },
  {
    id: 'moonstone',
    name: 'Moonstone',
    color: '#ece5d6',
    swatch: 'radial-gradient(circle at 32% 28%, #ffffff, #ece5d6 48%, #b3a894)',
    // Not on the sheets; sized at 8mm, inside their focal range.
    geometry: { kind: 'rondelle', radius: 0.367, height: 0.367, hole: BORE, chamfer: 0.042, profileSteps: 26 },
    finish: 'imitation-stone',
    role: 'focal',
    colorFamily: 'white',
    stone: {
      base: '#f1ebdd',
      secondary: '#cfc4ac',
      seed: 11,
      grain: 0.6,
      roughness: [0.12, 0.42],
      translucency: 0.1,
      sheenColor: '#bcd4ff',
      clearcoat: 0.7,
    },
  },
  {
    id: 'faceted-quartz',
    name: 'Faceted Quartz',
    color: '#e4ded0',
    swatch: 'conic-gradient(from 20deg, #ffffff, #d8d0bd, #ffffff, #cbc2ad, #ffffff)',
    // Sheet: 6mm faceted round. Real facets with rounded edges now, rather
    // than a low-segment lathe pretending to be cut.
    geometry: { kind: 'rondelle', radius: 0.3, height: 0.3, hole: BORE, chamfer: 0.032, profileSteps: 14, facets: 16 },
    finish: 'imitation-stone',
    role: 'focal',
    colorFamily: 'white',
    faceted: true,
    stone: {
      base: '#f4efe3',
      secondary: '#d5cbb6',
      seed: 21,
      grain: 0.4,
      roughness: [0.08, 0.28],
      translucency: 0.12,
      sheenColor: '#dfe9ff',
      clearcoat: 0.8,
    },
  },
  {
    id: 'labradorite',
    name: 'Labradorite',
    color: '#8f9aa2',
    swatch: 'radial-gradient(circle at 34% 30%, #9fd0ff, #6f7d88 45%, #3b444c)',
    // Sheet: 8-10mm sphere, taken at 9.
    geometry: { kind: 'rondelle', radius: 0.399, height: 0.399, hole: BORE, chamfer: 0.045, profileSteps: 26 },
    finish: 'imitation-stone',
    role: 'focal',
    colorFamily: 'grey',
    stone: {
      base: '#6d7780',
      secondary: '#454d55',
      seed: 47,
      grain: 0.5,
      roughness: [0.1, 0.34],
      clearcoat: 0.7,
      optic: 'labradorescence',
    },
  },
  {
    id: 'tiger-eye',
    name: 'Tiger Eye',
    color: '#9a6a24',
    swatch: 'linear-gradient(150deg, #e2b463, #9a6a24 45%, #4a2f0e)',
    // Sheet: 6-8mm sphere, taken at 7.
    geometry: { kind: 'rondelle', radius: 0.336, height: 0.336, hole: BORE, chamfer: 0.038, profileSteps: 26 },
    finish: 'imitation-stone',
    role: 'focal',
    colorFamily: 'brown',
    stone: {
      base: '#8a5d1f',
      secondary: '#4a2f0e',
      seed: 61,
      grain: 0.4,
      roughness: [0.08, 0.3],
      clearcoat: 0.65,
      optic: 'chatoyancy',
    },
  },
  {
    id: 'white-petal',
    name: 'White Petal',
    color: '#f3efe6',
    swatch: 'radial-gradient(circle at 34% 28%, #ffffff, #f3efe6 48%, #c2bbaa)',
    // Sheet: 2.3 x 1.5mm capsule. Prolate, so height exceeds radius.
    geometry: { kind: 'rondelle', radius: 0.114, height: 0.153, hole: BORE, chamfer: 0.02 },
    finish: 'acrylic-opaque',
    role: 'seed',
    colorFamily: 'white',
    opaque: { roughness: 0.13, translucency: 0.15 },
  },
  {
    id: 'amber-bicone',
    name: 'Amber Bicone',
    color: '#d99a2b',
    swatch: 'conic-gradient(from 210deg, #ffdc92, #d99a2b, #ffe6b0, #a8690d, #ffdc92)',
    // Sheet: 4.0 x 4.0mm.
    geometry: { kind: 'bicone', radius: 0.226, height: 0.226, hole: BORE, facets: 12 },
    finish: 'acrylic-transparent',
    role: 'spacer',
    colorFamily: 'orange',
    transparent: { transmission: 0.92, thickness: 0.45, roughness: 0.06, attenuationColor: '#b8720c', attenuationDistance: 0.5 },
  },
  {
    id: 'amber-cube',
    name: 'Amber Cube',
    color: '#c8860f',
    swatch: 'radial-gradient(circle at 32% 26%, #ffd88c, #c8860f 48%, #6f4405)',
    // Sheet: 3.5 x 2.5mm rounded cube — a barrel with the chamfer run heavy.
    geometry: { kind: 'barrel', radius: 0.206, height: 0.163, hole: BORE, chamfer: 0.072 },
    finish: 'acrylic-transparent',
    role: 'spacer',
    colorFamily: 'orange',
    transparent: { transmission: 0.9, thickness: 0.4, roughness: 0.07, attenuationColor: '#a86d08', attenuationDistance: 0.45 },
  },
  {
    id: 'olive-faceted',
    name: 'Olive Faceted Round',
    color: '#a9ca42',
    swatch: 'conic-gradient(from 30deg, #d3e878, #a9ca42, #e2f39a, #6f8c18, #d3e878)',
    // Sheet: 6.0mm multi-faceted round.
    geometry: { kind: 'rondelle', radius: 0.3, height: 0.3, hole: BORE, chamfer: 0.03, profileSteps: 14, facets: 18 },
    finish: 'acrylic-transparent',
    role: 'focal',
    colorFamily: 'green',
    transparent: { transmission: 0.93, thickness: 0.6, roughness: 0.05, attenuationColor: '#b6d652', attenuationDistance: 1.8 },
  },
  {
    id: 'pearl-rice',
    name: 'Pearl Rice',
    color: '#f2ece0',
    swatch: 'radial-gradient(circle at 36% 26%, #ffffff, #f2ece0 46%, #c9bfa9)',
    // Sheet: 6.0 x 4.0mm rice.
    geometry: { kind: 'rondelle', radius: 0.226, height: 0.3, hole: BORE, chamfer: 0.03, profileSteps: 24 },
    finish: 'pearl-coated',
    role: 'focal',
    colorFamily: 'white',
    pearl: { roughness: 0.24, iridescence: 0.45, sheenColor: '#ffe4c4', translucency: 0.1 },
  },
  {
    id: 'pearl-barrel',
    name: 'Pearl Barrel',
    color: '#f2ece0',
    swatch: 'radial-gradient(circle at 34% 28%, #fdfbf6, #f2ece0 46%, #cabfa8)',
    // Sheet: 4.0 x 2.8mm.
    geometry: { kind: 'rondelle', radius: 0.226, height: 0.176, hole: BORE, chamfer: 0.028 },
    finish: 'pearl-coated',
    role: 'spacer',
    colorFamily: 'white',
    pearl: { roughness: 0.26, iridescence: 0.4, sheenColor: '#ffe8cf', translucency: 0.09 },
  },
  {
    id: 'yellow-petal',
    name: 'Sunflower Petal',
    color: '#e8c22e',
    swatch: 'linear-gradient(160deg, #ffe98a, #e8c22e 45%, #8f7209)',
    // Sheet: 12.0 x 6.0 x 4.0mm, threaded along its long axis.
    // `radius` is the nominal lathe radius, not the achieved one: the taper
    // moves the widest point off the equator, so it is set high to land the
    // sheet's 6mm width.
    geometry: { kind: 'teardrop', radius: 0.354, height: 0.487, hole: BORE, taper: 0.62, profileSteps: 26 },
    finish: 'acrylic-opaque',
    role: 'focal',
    colorFamily: 'yellow',
    opaque: { roughness: 0.12, translucency: 0.12 },
  },
  {
    id: 'brown-centre',
    name: 'Sunflower Centre',
    color: '#4a2c18',
    swatch: 'radial-gradient(circle at 32% 26%, #a4795a, #4a2c18 48%, #1d0f06)',
    // Sheet: 6.0mm sphere. A dark opaque bead is almost pure specular, which
    // makes it the honest test of whether the rig is working.
    geometry: { kind: 'rondelle', radius: 0.3, height: 0.3, hole: BORE, chamfer: 0.032, profileSteps: 24 },
    finish: 'acrylic-opaque',
    role: 'focal',
    colorFamily: 'brown',
    opaque: { roughness: 0.1, translucency: 0.05 },
  },
  {
    id: 'gold-seed',
    name: 'Gold Seed',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 50% 50%, #3a2c10 24%, #f0c14b 30%, #fff0c0 48%, #96670f)',
    // Sheet: 2.0mm doughnut. Reads softer than the polished spacer, so it sits
    // at the rough end of the plating range.
    geometry: { kind: 'rondelle', radius: 0.139, height: 0.115, hole: BORE, chamfer: 0.024 },
    finish: 'metallized',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.28 },
  },
  {
    id: 'gold-endcap',
    name: 'Gold End Cap',
    color: '#f0c14b',
    swatch: 'linear-gradient(150deg, #fff2c9, #f0c14b 45%, #8f6310)',
    // Sheet: 4.0 x 2.2mm body. The attachment loop is a separate part and is
    // not modelled here.
    geometry: { kind: 'barrel', radius: 0.149, height: 0.226, hole: BORE, chamfer: 0.034 },
    finish: 'metallized',
    role: 'spacer',
    colorFamily: 'gold',
    metal: { roughness: 0.12 },
  },
  {
    id: 'gold-heart',
    name: 'Gold Heart Charm',
    color: '#f0c14b',
    swatch: 'radial-gradient(circle at 34% 26%, #fff6d4, #f0c14b 45%, #96670f)',
    geometry: { kind: 'heart', size: 0.16, depth: 0.13 },
    finish: 'metallized',
    role: 'charm',
    colorFamily: 'gold',
    charm: true,
    metal: { roughness: 0.11 },
  },
];
