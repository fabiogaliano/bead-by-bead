/**
 * The surround the whole app is shot against. The 3D canvas is transparent, so
 * this one gradient is the backdrop for both the strand and the interface —
 * changing it changes the photograph, not just the page.
 *
 * All six stay in the range where a white overlay still reads, and none of them
 * bottom out at black: gold and pearl need something to fall off against, and
 * against true black a polished bead reads as a dark tube with a bright stripe.
 * Each is a sweep rather than a flat fill — brighter behind the necklace,
 * falling off at the edges, the way a lit backdrop actually behaves.
 */

export interface Backdrop {
  id: string;
  name: string;
  /** Centre, mid and edge stops of the sweep. */
  sweep: [string, string, string];
  /** Flat centre colour, for the picker swatch. */
  swatch: string;
}

export const BACKDROPS: Backdrop[] = [
  {
    id: 'plum',
    name: 'Plum',
    sweep: ['oklch(0.34 0.028 322)', 'oklch(0.245 0.022 324)', 'oklch(0.155 0.015 326)'],
    swatch: 'oklch(0.3 0.026 322)',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    sweep: ['oklch(0.36 0.004 300)', 'oklch(0.26 0.004 300)', 'oklch(0.165 0.003 300)'],
    swatch: 'oklch(0.32 0.004 300)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    sweep: ['oklch(0.33 0.045 265)', 'oklch(0.235 0.04 262)', 'oklch(0.15 0.03 260)'],
    swatch: 'oklch(0.3 0.045 265)',
  },
  {
    id: 'forest',
    name: 'Forest',
    sweep: ['oklch(0.33 0.038 165)', 'oklch(0.235 0.032 163)', 'oklch(0.15 0.024 160)'],
    swatch: 'oklch(0.3 0.038 165)',
  },
  {
    id: 'cocoa',
    name: 'Cocoa',
    sweep: ['oklch(0.35 0.035 60)', 'oklch(0.25 0.03 55)', 'oklch(0.16 0.022 50)'],
    swatch: 'oklch(0.32 0.035 58)',
  },
  {
    id: 'ash',
    name: 'Ash',
    sweep: ['oklch(0.58 0.008 90)', 'oklch(0.47 0.008 90)', 'oklch(0.34 0.007 90)'],
    swatch: 'oklch(0.54 0.008 90)',
  },

  /*
   * The soft set. Light enough that the falloff has to be gentler — a steep
   * vignette on a pale ground turns to mud rather than reading as light — so
   * these drop about half as far from centre to edge as the deep ones do.
   * Chroma stays low: at this lightness a little goes a long way, and the
   * backdrop is not what anyone is meant to be looking at.
   */
  {
    id: 'mist',
    name: 'Mist',
    sweep: ['oklch(0.76 0.012 240)', 'oklch(0.69 0.012 240)', 'oklch(0.58 0.011 240)'],
    swatch: 'oklch(0.74 0.012 240)',
  },
  {
    id: 'blush',
    name: 'Blush',
    sweep: ['oklch(0.78 0.022 20)', 'oklch(0.71 0.022 18)', 'oklch(0.6 0.02 16)'],
    swatch: 'oklch(0.76 0.022 20)',
  },
  {
    id: 'sand',
    name: 'Sand',
    sweep: ['oklch(0.79 0.026 82)', 'oklch(0.72 0.026 80)', 'oklch(0.61 0.024 78)'],
    swatch: 'oklch(0.77 0.026 82)',
  },
  {
    id: 'sage',
    name: 'Sage',
    sweep: ['oklch(0.76 0.022 150)', 'oklch(0.69 0.022 150)', 'oklch(0.58 0.02 148)'],
    swatch: 'oklch(0.74 0.022 150)',
  },
  {
    id: 'lilac',
    name: 'Lilac',
    sweep: ['oklch(0.76 0.026 305)', 'oklch(0.69 0.026 305)', 'oklch(0.58 0.024 303)'],
    swatch: 'oklch(0.74 0.026 305)',
  },
  {
    id: 'sky',
    name: 'Sky',
    sweep: ['oklch(0.78 0.03 235)', 'oklch(0.71 0.03 234)', 'oklch(0.6 0.028 232)'],
    swatch: 'oklch(0.76 0.03 235)',
  },
];

export const findBackdrop = (id: string): Backdrop =>
  BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0];

export const sweepOf = ({ sweep }: Backdrop) =>
  `radial-gradient(130% 95% at 50% 32%, ${sweep[0]} 0%, ${sweep[1]} 45%, ${sweep[2]} 100%)`;
