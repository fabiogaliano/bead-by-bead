import type { BeadFinish, BeadRole, BeadTemplate, ColorFamily } from './library';

/**
 * How the gallery is organised `D7`. Role groups the shelves; material and
 * colour narrow across all of them at once. Both are needed, because she often
 * does not know exactly which bead she wants.
 */

/** Focal before charm, spacer before focal: smallest and most-used first. */
export const ROLE_ORDER: BeadRole[] = ['seed', 'spacer', 'focal', 'charm'];

export const ROLE_LABELS: Record<BeadRole, string> = {
  seed: 'Seed',
  spacer: 'Spacer',
  focal: 'Focal',
  charm: 'Charm',
};

export const MATERIAL_ORDER: BeadFinish[] = [
  'metallized',
  'acrylic-transparent',
  'acrylic-opaque',
  'pearl-coated',
  'imitation-stone',
];

/**
 * Chips are labelled the way a maker shops, not the way the renderer thinks.
 * She is looking for a gold bead or a pearl; that every one of them is molded
 * acrylic underneath is our problem, not hers.
 */
export const MATERIAL_LABELS: Record<BeadFinish, string> = {
  metallized: 'Gold',
  'acrylic-transparent': 'Clear',
  'acrylic-opaque': 'Opaque',
  'pearl-coated': 'Pearl',
  'imitation-stone': 'Stone',
};

/** Metals, then neutrals, then the spectrum. Alphabetical would scatter greys. */
export const COLOR_ORDER: ColorFamily[] = [
  'gold', 'silver', 'white', 'cream', 'grey', 'black', 'brown', 'clear',
  'pink', 'red', 'peach', 'orange', 'yellow', 'green', 'blue', 'purple',
];

export const COLOR_LABELS: Record<ColorFamily, string> = {
  gold: 'Gold', silver: 'Silver', white: 'White', cream: 'Cream',
  grey: 'Grey', black: 'Black', brown: 'Brown', clear: 'Clear',
  pink: 'Pink', red: 'Red', peach: 'Peach', orange: 'Orange',
  yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple',
};

/** A dot for each colour chip, so the row can be read without reading it. */
export const COLOR_SWATCHES: Record<ColorFamily, string> = {
  gold: '#f0c14b', silver: '#d6dade', white: '#f4f1ea', cream: '#e8d7b4',
  grey: '#9aa0a6', black: '#2b2b2e', brown: '#8b5e3c', clear: '#dfe7ef',
  pink: '#e9a7bd', red: '#c8453f', peach: '#e6a98e', orange: '#e08a3c',
  yellow: '#e8cf58', green: '#b7d43c', blue: '#5b8fd6', purple: '#8b6fc4',
};

export interface BeadFilter {
  /** `null` is "all", which is not the same as every chip selected. */
  material: BeadFinish | null;
  color: ColorFamily | null;
}

export const NO_FILTER: BeadFilter = { material: null, color: null };

export const isFiltered = (filter: BeadFilter) =>
  filter.material !== null || filter.color !== null;

export const matches = (template: BeadTemplate, filter: BeadFilter) =>
  (filter.material === null || template.finish === filter.material) &&
  (filter.color === null || template.colorFamily === filter.color);

/**
 * Only the values the library actually holds, in canonical order. A facet with
 * no results behind it is a dead end, and offering twelve colours to a library
 * of five is how a filter row stops being read at all.
 */
export function presentFacets(beads: BeadTemplate[]) {
  const materials = new Set(beads.map((b) => b.finish));
  const colors = new Set(beads.map((b) => b.colorFamily));
  return {
    materials: MATERIAL_ORDER.filter((m) => materials.has(m)),
    colors: COLOR_ORDER.filter((c) => colors.has(c)),
  };
}

/** Role groups in canonical order, empty groups dropped. */
export function groupByRole(beads: BeadTemplate[]) {
  return ROLE_ORDER.map((role) => ({
    role,
    label: ROLE_LABELS[role],
    beads: beads.filter((b) => b.role === role),
  })).filter((group) => group.beads.length > 0);
}
