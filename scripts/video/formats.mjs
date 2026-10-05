/**
 * Output sizes, chosen so nothing is ever upscaled.
 *
 * The CSS viewport is picked first, for how the interface should read in a
 * feed, and the device scale factor is whatever turns it into the delivery
 * resolution. Both land at or under r3f's `dpr={[1, 2]}` clamp, so the 3D is
 * rendered at full output resolution rather than blown up from half of it.
 */
export const FORMATS = {
  /** 1280x720 at 1.5x. The interface reads a size larger than at native 1080p. */
  wide: {
    css: { w: 1280, h: 720 },
    dpr: 1.5,
    out: { w: 1920, h: 1080 },
    ext: 'png',
    frame: { format: 'png' },
  },

  /** 540x960 at 2x — under the 639px compact breakpoint, so this is the phone
      layout with the island, not a cropped desktop. */
  tall: {
    css: { w: 540, h: 960 },
    dpr: 2,
    out: { w: 1080, h: 1920 },
    mobile: true,
    ext: 'png',
    frame: { format: 'png' },
  },
};
