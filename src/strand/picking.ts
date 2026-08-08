/**
 * Marks objects that outrank the wire's oversized hit tube. The tube is
 * deliberately wider than the smallest beads so the hair-thin wire stays easy
 * to click, and it steps aside whenever a tagged object is under the cursor.
 */
export const CLAIMS_CLICK = { claimsClick: true };

/**
 * r3f fires onClick on pointer-up regardless of how far the pointer travelled,
 * so orbiting the camera across the wire used to spawn a bead. Every canvas
 * handler consults this instead.
 */
const DRAG_SLOP = 5;
let downX = 0;
let downY = 0;
let coarse = false;

export function trackPointerDown(e: { clientX: number; clientY: number; pointerType?: string }) {
  downX = e.clientX;
  downY = e.clientY;
  coarse = e.pointerType === 'touch' || e.pointerType === 'pen';
}

export function wasDrag(e: { clientX: number; clientY: number }) {
  return Math.hypot(e.clientX - downX, e.clientY - downY) > DRAG_SLOP;
}

/**
 * Read from the gesture that is actually in progress rather than from a media
 * query, so a laptop with a touchscreen gets the right behaviour per input
 * rather than per device.
 */
export function isCoarsePointer() {
  return coarse;
}

/**
 * What a click on a bead means, decided by where along the bead it landed
 * rather than by a global mode. The middle of a bead is the bead; its ends are
 * the seams either side of it, which is where a new bead goes in.
 *
 * Fraction of the half-extent beyond which a hit counts as a seam. The bead
 * keeps the larger share, since replacing is the more common edit and the seams
 * are backed up by the strand strip for precision work.
 *
 * Entering and leaving use different thresholds — a Schmitt trigger. With one
 * boundary, a cursor resting exactly on it flips on sub-pixel jitter, and on a
 * strand that reads as the whole thing twitching open and shut.
 */
const SEAM_ENTER = 0.45;
const SEAM_LEAVE = 0.34;

export type BeadIntent =
  | { kind: 'replace' }
  | { kind: 'insert'; index: number }
  | { kind: 'remove' };

/**
 * @param localY Hit point in the bead's own frame. Every bead is lathed around
 *   local Y and rotated onto the wire tangent, so local +Y always points along
 *   increasing arc length.
 * @param half Half the bead's extent along the wire.
 */
export function beadIntent(
  side: 'left' | 'right',
  index: number,
  localY: number,
  half: number,
  modifiers: { altKey: boolean; shiftKey: boolean },
  /** Whether this bead is already previewing an insert, for the leave threshold. */
  sticky = false
): BeadIntent {
  if (modifiers.shiftKey) return { kind: 'remove' };
  // Seam zones are learned by hovering, and touch has no hover. Rather than
  // fake it with a confirm tap on the hot path, a tap on the strand always
  // means the bead itself; inserting and removing move to the strand strip,
  // where the targets are explicit, labelled and finger-sized.
  if (modifiers.altKey || half <= 0 || isCoarsePointer()) return { kind: 'replace' };

  const offset = localY / half;
  if (Math.abs(offset) < (sticky ? SEAM_LEAVE : SEAM_ENTER)) return { kind: 'replace' };

  // Arc length grows toward the centre on the left arm and away from it on the
  // right, so the same sign of localY points at opposite neighbours. Splicing
  // at `index` pushes this bead outward; at `index + 1` it lands outside it.
  const towardsCentre = side === 'left' ? offset > 0 : offset < 0;
  return { kind: 'insert', index: towardsCentre ? index : index + 1 };
}
