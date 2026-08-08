import { type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useIslandMorph } from '@/lib/motion';
import { cn } from '@/lib/utils';

/**
 * The one shape the phone's chrome opens into: a tab you can already see —
 * the mode pill, the menu button — with a panel that unfolds from underneath it
 * and joins onto it, rather than a second surface arriving from somewhere else.
 */

/** Quad ease-out: everything here is entering or leaving, never travelling. */
const EASE_OUT = [0.25, 0.46, 0.45, 0.94] as const;

/**
 * The panel half. Height rather than scale, so the contents keep their
 * proportions on the way out; opaque, unlike every other surface here, because
 * the tab sits half inside it and two translucent layers over each other would
 * draw their overlap as a third, lighter shape.
 */
export function IslandPanel({ className, contentClassName, style, children }: {
  className?: string;
  contentClassName?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  const morph = useIslandMorph();
  const reduceMotion = useReducedMotion();

  // The box springs; the surface it is made of does not. Running opacity on the
  // same spring left the panel still resolving after it had stopped moving,
  // which reads as a second, slower animation following the first one.
  const box = reduceMotion
    ? { duration: 0 }
    : { ...morph, opacity: { duration: 0.15, ease: EASE_OUT } };

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={box}
      style={style}
      className={cn('overflow-hidden bg-card', className)}
    >
      {/* Blurred in behind its own fade: the box is still travelling when the
          contents land, and sharp text arriving mid-morph is the part the eye
          catches as a jump. Out faster than in, so the text has cleared before
          the box closes over it. */}
      <motion.div
        initial={{ opacity: 0, filter: 'blur(4px)' }}
        animate={{ opacity: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, filter: 'blur(4px)', transition: { duration: 0.12, ease: EASE_OUT } }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
        className={contentClassName}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** How far the fillet reaches under the tab, to be cut back by the tab's own curve. */
const BLEED = 3;

/**
 * One corner of the join between a tab and the panel it sits in: the arc that
 * runs tangent to the tab's own curve at one end and flat into the panel's edge
 * at the other. Two of them turn a pill resting on a box into one shape, and
 * two more do the same for a handle hanging off the bottom.
 *
 * Both tangents are solved rather than eyeballed. An arc laid against the tab's
 * *box* instead of its curve leaves a crescent of background between the two,
 * up to a pixel wide and tapering to nothing — which is exactly the shape the
 * eye reads as a stray whisker. So the arc's centre is placed at r + R from the
 * tab's corner circle, the square is drawn a few pixels under the tab, and the
 * tab's own circle is masked back out of it.
 *
 * Renders inside the tab, which is what makes it follow a tab whose width
 * changes with the name in it.
 */
export function Fillet({ side, edge, tab, seam, radius, shown }: {
  side: 'left' | 'right';
  edge: 'top' | 'bottom';
  /** Height of the tab, whose corner radius is half of it. */
  tab: number;
  /** Where the panel's edge crosses the tab, measured from the tab's top. */
  seam: number;
  /** Radius of the arc joining the two. */
  radius: number;
  shown: boolean;
}) {
  const r = tab / 2;
  // Centre of the arc: `radius` clear of the panel's edge, and tangent to the
  // tab's corner circle, which puts it at r + radius from that circle's centre.
  const cy = edge === 'top' ? seam - radius : seam + radius;
  const cx = r - Math.sqrt((r + radius) ** 2 - (cy - r) ** 2);

  const top = edge === 'top' ? cy : seam;
  const corner = `${side === 'left' ? '0' : '100%'} ${edge === 'top' ? '0' : '100%'}`;
  // The tab's corner circle in the square's own coordinates, mirrored for the
  // side it sits on.
  const capX = side === 'left' ? r - cx : BLEED - r;

  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute transition-opacity duration-200',
        side === 'left' ? 'right-full' : 'left-full',
        shown ? 'opacity-100' : 'opacity-0'
      )}
      style={{
        top,
        width: -cx + BLEED,
        height: radius,
        // Slid under the tab by the same bleed the width carries, so the two
        // numbers cannot drift apart.
        [side === 'left' ? 'marginRight' : 'marginLeft']: -BLEED,
        // Half a pixel of ramp rather than a hard stop: an aliased arc against a
        // flat edge is the other thing the eye finds in a join like this.
        background: `radial-gradient(circle ${radius}px at ${corner}, transparent ${radius - 0.5}px, var(--card) ${radius}px)`,
        maskImage: `radial-gradient(circle ${r}px at ${capX}px ${r - top}px, transparent ${r - 0.5}px, #000 ${r}px)`,
      }}
    />
  );
}
