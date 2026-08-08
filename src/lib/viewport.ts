import { useSyncExternalStore } from 'react';

/**
 * A phone-width window, where the frame stops being a frame: the side panels
 * are 16rem and 18rem wide, so on anything narrower than this they stop sitting
 * beside the wire and start sitting on top of it.
 *
 * Matches Tailwind's `sm` breakpoint, so the classes that respond to it and the
 * behaviour that responds to it change over at the same width.
 */
const COMPACT = '(max-width: 639px)';

/** Read at call time rather than cached: a phone can be turned sideways. */
export const isCompact = () =>
  typeof window !== 'undefined' && window.matchMedia(COMPACT).matches;

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(COMPACT);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * For the differences a media query cannot express on its own — the bead
 * controls do not move between two stylesheets on this breakpoint, they move
 * between two different homes.
 */
export const useIsCompact = () => useSyncExternalStore(subscribe, isCompact, () => false);
