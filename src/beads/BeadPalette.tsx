import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BeadTemplate } from '@/beads/library';
import { cn } from '@/lib/utils';
import { useIsCompact } from '@/lib/viewport';
import { useBeadThumbnails } from '@/beads/useBeadThumbnails';
import { useStore } from '@/store/useStore';

/**
 * Beads on a workbench, not swatches in a widget. With the previews rendered as
 * cut-outs there is nothing to contain, so state is carried by the beads
 * themselves: the loaded one lifts and the rest recede.
 *
 * Which beads it shows is not its business. The palette belongs to the project
 * and `beads/` may not read `projects/`, so the list arrives as a prop.
 */
export function BeadPalette({ beads }: { beads: BeadTemplate[] }) {
  const activeBeadId = useStore((s) => s.activeBeadId);
  const armed = useStore((s) => s.armed);
  const pickBead = useStore((s) => s.pickBead);
  const setHoveredBeadId = useStore((s) => s.setHoveredBeadId);
  const thumbnails = useBeadThumbnails();
  const compact = useIsCompact();

  const rowRef = useRef<HTMLDivElement>(null);
  /** Which sides still have beads past the edge, so only those get an arrow. */
  const [more, setMore] = useState({ start: false, end: false });

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    const update = () => {
      // A pixel of rounding at either end is not "more beads this way".
      const end = row.scrollWidth - row.clientWidth - row.scrollLeft;
      setMore({ start: row.scrollLeft > 2, end: end > 2 });
    };

    update();
    row.addEventListener('scroll', update, { passive: true });
    // The row overflows when the window narrows or the project's palette
    // changes, neither of which is a scroll.
    const resize = new ResizeObserver(update);
    resize.observe(row);
    return () => {
      row.removeEventListener('scroll', update);
      resize.disconnect();
    };
  }, [beads]);

  /** Most of a screenful, so a page keeps a bead or two of context either side. */
  const page = (direction: -1 | 1) =>
    rowRef.current?.scrollBy({
      left: direction * rowRef.current.clientWidth * 0.8,
      behavior: 'smooth',
    });

  // A plain fade is a ramp, so it is still handing back opaque pixels by the
  // time it reaches the far side of an arrow — which is how a bead ends up
  // showing through one. Where an arrow is, the mask holds fully transparent
  // across its whole width first and only then ramps back in. Each side is
  // measured off its own arrow, so a row with nowhere to scroll keeps both
  // edges sharp rather than dimming a bead that nothing is covering.
  //
  // On a phone there is no arrow to clear and no need for one — a row of beads
  // under a thumb is swiped. The hold goes, which is a bead's worth of row
  // handed back, and the ramp takes a whole bead instead of most of one: with
  // nothing else saying the row continues, the fade has to say it on its own.
  const HOLD = compact ? 0 : 40;
  const RAMP = compact ? 56 : 64;
  const mask = [
    `transparent ${more.start ? HOLD : 0}px`,
    `black ${more.start ? RAMP : 0}px`,
    `black calc(100% - ${more.end ? RAMP : 0}px)`,
    `transparent calc(100% - ${more.end ? HOLD : 0}px)`,
  ].join(', ');

  return (
    // The row scrolls; the wrapper holds still so the arrows have an edge to
    // sit on that does not move out from under them.
    <div className="relative flex min-w-0 items-center">
      <div
        ref={rowRef}
        className={cn(
          // Padding is the card's job now; what stays here is the room the
          // loaded bead needs to lift into and to sit its underline in.
          // min-w-0 or the row refuses to shrink below its content inside the
          // card's flex, and scrolls the card off the screen instead of itself.
          'flex min-w-0 items-end gap-1 overflow-x-auto px-3 pt-2 pb-1.5',
          '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
        )}
        style={{ maskImage: `linear-gradient(to right, ${mask})` }}
        onPointerLeave={() => setHoveredBeadId(null)}
      >
        {beads.map((template) => {
          const isActive = activeBeadId === template.id;
          const loaded = isActive && armed;

          return (
            <button
              key={template.id}
              onClick={() => pickBead(template.id)}
              onPointerEnter={() => setHoveredBeadId(template.id)}
              className={cn(
                'group relative grid size-14 shrink-0 place-items-center',
                'transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
                loaded ? '-translate-y-1.5 opacity-100' : 'opacity-55 hover:opacity-100'
              )}
            >
              {thumbnails[template.id] ? (
                <img
                  src={thumbnails[template.id]}
                  alt={template.name}
                  draggable={false}
                  className={cn(
                    'size-full transition-[filter] duration-200',
                    loaded && '[filter:drop-shadow(0_3px_6px_rgba(0,0,0,0.55))]'
                  )}
                />
              ) : (
                <span
                  className="size-9 rounded-full"
                  style={{ background: template.swatch ?? template.color }}
                />
              )}

              {/* Under the bead rather than around it: a ring would draw a box
                  back around a preview that was cut out to avoid one. Only the
                  loaded bead gets one — disarmed, nothing is held, so the row
                  should read as empty-handed rather than still pointing at the
                  last type she happened to click. */}
              <span
                className={cn(
                  'absolute -bottom-1 h-1 rounded-full transition-[width,background-color] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
                  loaded ? 'w-6 bg-primary' : 'w-0 bg-transparent'
                )}
              />
            </button>
          );
        })}

      </div>

      {/* The fade alone says the row continues; it does not say it can be
          moved, and on a trackpad-less mouse there is nothing to move it with.
          Each arrow appears only for the side that still has beads on it.

          A thumb needs none of that, and the two arrows cost it a bead of row
          at each end to sit over. */}
      {!compact && (
        <>
          <Edge side="start" shown={more.start} onClick={() => page(-1)} />
          <Edge side="end" shown={more.end} onClick={() => page(1)} />
        </>
      )}
    </div>
  );
}

function Edge({ side, shown, onClick }: {
  side: 'start' | 'end';
  shown: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={side === 'start' ? 'Earlier beads' : 'More beads'}
      aria-hidden={!shown}
      tabIndex={shown ? undefined : -1}
      onClick={onClick}
      className={cn(
        // Full height of the row for the target, a small mark inside it: the
        // beads are what this row is for, and the arrow is only a way through.
        'absolute inset-y-0 z-10 flex items-center px-1',
        'text-muted-foreground transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
        'hover:text-foreground',
        side === 'start' ? 'left-0' : 'right-0',
        shown ? 'opacity-100' : 'pointer-events-none scale-90 opacity-0'
      )}
    >
      <span className="grid size-7 place-items-center rounded-full bg-card ring-1 ring-border">
        {side === 'start' ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
      </span>
    </button>
  );
}
