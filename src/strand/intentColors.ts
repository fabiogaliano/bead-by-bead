/**
 * One palette for what a click is about to do, shared by the 3D strand and the
 * flat strip so the same colour never means two things in the two views.
 *
 * Colour is the secondary signal here — insert is told apart from replace by
 * the strand physically opening a gap, which survives colour blindness and
 * greyscale. These just reinforce it.
 */
export const INTENT_COLOR = {
  /** Persistent focus, not an impending action. */
  select: '#b18cff',
  replace: '#ffb454',
  insert: '#5ec8ff',
  remove: '#ff6b6b',
} as const;
