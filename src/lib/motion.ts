import { useReducedMotion } from 'framer-motion';

/**
 * 400/30 is the tuning the Dynamic Island clones converge on: enough weight
 * that the box arrives rather than snaps, and just short of a visible bounce.
 */
export function useIslandMorph() {
  const reduceMotion = useReducedMotion();

  return reduceMotion
    ? ({ duration: 0 } as const)
    : ({ type: 'spring', stiffness: 400, damping: 30 } as const);
}
