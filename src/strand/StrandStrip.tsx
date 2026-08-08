import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Crosshair, Plus, X } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { findBead } from '@/beads/registry';
import { cn } from '@/lib/utils';
import { INTENT_COLOR } from '@/strand/intentColors';
import { useBeadThumbnails } from '@/beads/useBeadThumbnails';
import { useStore, type BeadConfig, type Side } from '@/store/useStore';

/**
 * The necklace unrolled: outermost left bead through the pendant to the
 * outermost right bead. The 3D view is where a strand is judged, but occlusion
 * and depth make it a poor place to hit an exact gap — so precise sequence work
 * happens here, on targets that hold still and can't hide behind each other.
 * It is also the only place insert, remove and reorder are reachable by touch,
 * where the canvas has no hover to preview them with.
 *
 * Reordering stays inside one arm. Dragging a bead across the pendant has no
 * meaning under Mirror, and without it the two arms are independent lists.
 */

const DRAG_SLOP = 4;

/** How long a bead stays marked after it lands, so the eye can find where it went. */
const LANDING_MS = 700;

/** On-screen travel, so ease-in-out; long enough to read a reorder as movement. */
const MOVE_TRANSITION = { duration: 0.32, ease: [0.645, 0.045, 0.355, 1] } as const;
const ENTER_TRANSITION = { duration: 0.18, ease: [0.215, 0.61, 0.355, 1] } as const;
const EXIT_TRANSITION = { duration: 0.14, ease: [0.55, 0.055, 0.675, 0.19] } as const;

/** Display order runs outermost-first on the left arm, which is the arm reversed. */
const displayOrder = (beads: BeadConfig[], side: Side) =>
  beads.map((bead, index) => ({ bead, index })).sort((a, b) =>
    side === 'left' ? b.index - a.index : a.index - b.index
  );

/** Seam `d` counted along the display row, expressed as a splice index into the arm. */
const seamToArmIndex = (side: Side, length: number, d: number) =>
  side === 'left' ? length - d : d;

const otherSide = (side: Side): Side => (side === 'left' ? 'right' : 'left');

export function StrandStrip() {
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);
  const armed = useStore((s) => s.armed);
  const mirrorMode = useStore((s) => s.mirrorMode);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const selectedBeadId = useStore((s) => s.selectedBeadId);
  const replaceBead = useStore((s) => s.replaceBead);
  const insertBead = useStore((s) => s.insertBead);
  const removeBead = useStore((s) => s.removeBead);
  const addBead = useStore((s) => s.addBead);
  const setCenterBead = useStore((s) => s.setCenterBead);
  const selectBead = useStore((s) => s.selectBead);
  const moveBead = useStore((s) => s.moveBead);

  const thumbnails = useBeadThumbnails();
  const reduceMotion = useReducedMotion();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pendantRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef(new Map<string, HTMLElement>());
  const pending = useRef<{ side: Side; index: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<{ side: Side; from: number; to: number } | null>(null);
  const [openSeam, setOpenSeam] = useState<string | null>(null);
  const [nearRow, setNearRow] = useState(false);
  /** Instances the last drop moved — both arms of a mirrored pair. */
  const [landed, setLanded] = useState<string[]>([]);
  const [offCentre, setOffCentre] = useState(false);

  const armOf = (side: Side) => (side === 'left' ? leftBeads : rightBeads);

  /**
   * The two gaps either side of the bead in flight are the slot it already
   * occupies, so they are not destinations — dropping into one changes nothing.
   * Treating them as home instead of as targets means the preview never offers
   * a move that the drop won't make, and leaves a bead-wide dead zone to let go
   * in when you change your mind.
   */
  const dragHome = !!drag && (drag.to === drag.from || drag.to === drag.from + 1);
  /** Under Mirror a reorder lands in both arms, so both arms have to preview it. */
  const dragMoves = (side: Side) => !!drag && (drag.side === side || mirrorMode);

  useEffect(() => {
    if (landed.length === 0) return;
    const timer = setTimeout(() => setLanded([]), LANDING_MS);
    return () => clearTimeout(timer);
  }, [landed]);

  /** How far the pendant sits from the middle of the visible strip, in pixels. */
  const centreOffset = () => {
    const scroller = scrollerRef.current;
    const pendant = pendantRef.current;
    if (!scroller || !pendant) return 0;
    const strip = scroller.getBoundingClientRect();
    const middle = pendant.getBoundingClientRect();
    return middle.left + middle.width / 2 - (strip.left + strip.width / 2);
  };

  // scrollBy rather than scrollIntoView, which is free to scroll ancestors too.
  const recentre = (behavior: ScrollBehavior) =>
    scrollerRef.current?.scrollBy({ left: centreOffset(), behavior });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // A pixel or two of drift is rounding, not something worth a button.
    const update = () => setOffCentre(Math.abs(centreOffset()) > 8);
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [leftBeads, rightBeads, centerBead]);

  // A strand wider than the strip starts scrolled to its left end, which for a
  // loaded variation means opening on the outermost bead of one arm rather than
  // on the pendant everything is arranged around.
  const wasEmpty = useRef(true);
  useEffect(() => {
    const empty = !centerBead && leftBeads.length === 0 && rightBeads.length === 0;
    if (wasEmpty.current && !empty) recentre('auto');
    wasEmpty.current = empty;
  }, [leftBeads, rightBeads, centerBead]);

  /** Nearest gap to a screen x, as a splice index into the given arm. */
  const seamAt = (side: Side, clientX: number) => {
    const length = armOf(side).length;
    const rects: DOMRect[] = [];
    for (const { index } of displayOrder(armOf(side), side)) {
      const el = chipRefs.current.get(`${side}:${index}`);
      if (el) rects.push(el.getBoundingClientRect());
    }
    if (rects.length === 0) return 0;

    let best = 0;
    let bestDistance = Infinity;
    for (let d = 0; d <= rects.length; d++) {
      const x =
        d === 0 ? rects[0].left
        : d === rects.length ? rects[rects.length - 1].right
        : (rects[d - 1].right + rects[d].left) / 2;
      const distance = Math.abs(clientX - x);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = d;
      }
    }
    return seamToArmIndex(side, length, best);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLElement>, side: Side, index: number) => {
    // A drop that never produced a click would otherwise leave the flag armed
    // and swallow the next real one.
    suppressClick.current = false;
    pending.current = { side, index, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const start = pending.current;
    if (!start) return;
    if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_SLOP) return;
    setDrag({ side: start.side, from: start.index, to: seamAt(start.side, e.clientX) });
  };

  const handlePointerUp = () => {
    pending.current = null;
    if (!drag) return;

    // Read the instances before the move, so the landing mark can follow them
    // to wherever the reorder puts them — under Mirror that is one per arm.
    const moved = armOf(drag.side)[drag.from];
    const partner = mirrorMode ? armOf(otherSide(drag.side))[drag.from] : undefined;
    const settles = drag.from !== drag.to && drag.from + 1 !== drag.to;

    moveBead(drag.side, drag.from, drag.to);
    // The pointerup that ended a drag is followed by a click; that click meant
    // "drop here", not "replace this bead".
    suppressClick.current = true;
    setDrag(null);
    if (settles) setLanded([moved?.id, partner?.id].filter((id): id is string => !!id));
  };

  const handlePointerCancel = () => {
    pending.current = null;
    setDrag(null);
  };

  const handleChipClick = (e: ReactMouseEvent, side: Side | 'center', index: number, instanceId: string) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (e.shiftKey) {
      removeBead(side, index);
      return;
    }
    if (!armed && !e.altKey) {
      selectBead(selectedBeadId === instanceId ? null : instanceId);
      return;
    }
    if (side === 'center') setCenterBead(activeBeadId);
    else replaceBead(side, index, activeBeadId);
  };

  const previewOf = (beadId: string) => {
    const template = findBead(beadId);
    return { src: thumbnails[beadId], fallback: template.swatch ?? template.color, name: template.name };
  };

  /**
   * An end cap, not a gap. At the outermost slot of an arm there is no bead on
   * the far side to part from, so showing the strand opening there would be a
   * lie — this appends, and says so with the same dashed plus the empty pendant
   * slot uses.
   */
  const renderEndCap = (side: Side) => (
    <button
      key={`end-${side}`}
      aria-label={`Add a bead to the ${side} end`}
      disabled={!armed}
      onClick={() => addBead(side, activeBeadId)}
      className="mx-1 grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-white/20 text-muted-foreground transition-[color,border-color,opacity] duration-150 not-disabled:hover:border-white/45 not-disabled:hover:text-foreground disabled:opacity-40"
    >
      <Plus className="size-3.5" />
    </button>
  );

  /**
   * `phantom` is a gap that only a drag can use: the arm ends and the sides of
   * an empty pendant are places a bead can land but not places to insert one,
   * since the end cap and the pendant slot already own that click. It holds no
   * width at rest, so the row doesn't shift when a drag begins.
   */
  const renderSeam = (side: Side, d: number, phantom = false) => {
    const key = `${side}:${d}`;
    const armIndex = seamToArmIndex(side, armOf(side).length, d);
    // Mid-drag the hover is meaningless — the pointer is captured by the bead in
    // flight — so the drop target is the only gap allowed to open.
    const targeted = dragMoves(side) && drag!.to === armIndex;
    const open = drag ? targeted && !dragHome : openSeam === key;
    const deadTarget = dragMoves(side) && (armIndex === drag!.from || armIndex === drag!.from + 1);
    // A drag previews the bead being carried, not the one loaded in the palette.
    // They are rarely the same bead, and the wrong one reads as the wrong drop.
    // Each arm previews its own bead, since Mirror moves a pair, not one bead.
    const inFlight = dragMoves(side) ? armOf(side)[drag!.from] : undefined;
    const ghost = previewOf(inFlight?.beadId ?? activeBeadId);

    // Width is the whole affordance: the strand visibly parts to make room.
    // Nothing is rendered outside these bounds, so an open seam can never paint
    // over the beads either side of it.
    const className = cn(
      'relative flex h-12 shrink-0 items-center justify-center overflow-hidden outline-none',
      'transition-[width] duration-150 ease-[cubic-bezier(0.2,0,0,1)]',
      open ? 'w-12' : phantom ? 'w-0' : 'w-3 pointer-coarse:w-6'
    );

    const ghostNode = ghost.src ? (
      <img src={ghost.src} alt="" className="size-10 opacity-65" />
    ) : (
      <span className="size-8 rounded-full opacity-65" style={{ background: ghost.fallback }} />
    );

    // Disarmed, a gap is not a click target — but it is still where a dragged
    // bead lands, and a reorder is the one edit that needs no loaded bead.
    // Holding the resting width keeps the row from reflowing either way.
    if (!armed || phantom) {
      return (
        <span key={`seam-${key}`} className={className}>
          {open && ghostNode}
        </span>
      );
    }

    return (
      <button
        key={`seam-${key}`}
        aria-label={`Insert ${ghost.name} here`}
        onPointerEnter={() => setOpenSeam(key)}
        onPointerLeave={() => setOpenSeam((current) => (current === key ? null : current))}
        onClick={() => insertBead(side, armIndex, activeBeadId)}
        className={className}
      >
        {open ? (
          ghostNode
        ) : (
          // Gaps only hint themselves once the cursor is near the strand, so a
          // resting row is beads and nothing else. A gap that a drag can't land
          // in drops its hint for the duration, rather than dangling a target.
          <span
            className={cn(
              'size-1 rounded-full bg-white/35 transition-opacity duration-200',
              deadTarget ? 'opacity-0'
              : nearRow ? 'opacity-100'
              : 'opacity-0 pointer-coarse:opacity-100'
            )}
          />
        )}
      </button>
    );
  };

  const renderChip = (side: Side | 'center', index: number, bead: BeadConfig) => {
    const { src, fallback, name } = previewOf(bead.beadId);
    const selected = selectedBeadId === bead.id;
    const center = side === 'center';
    // Hollowed out only while the drag has somewhere to go. Over its own slot
    // the bead is staying put, and dimming it there would promise a move.
    const dragging = !center && dragMoves(side) && drag!.from === index && !dragHome;
    // Same glow selection uses: after a drop it is the answer to "where did it
    // go", and under Mirror it is also the answer to "what else moved".
    const marked = selected || landed.includes(bead.id);

    return (
      <motion.div
        key={bead.id}
        layout={!reduceMotion}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={
          reduceMotion
            ? { opacity: 0, transition: { duration: 0 } }
            : { opacity: 0, scale: 0.7, transition: EXIT_TRANSITION }
        }
        transition={{
          layout: reduceMotion ? { duration: 0 } : MOVE_TRANSITION,
          ...(reduceMotion ? { duration: 0 } : ENTER_TRANSITION),
        }}
        className={cn('group/chip relative shrink-0', center ? 'size-14' : 'size-11')}
      >
        <button
          ref={(el) => {
            if (el) chipRefs.current.set(`${side}:${index}`, el);
            else chipRefs.current.delete(`${side}:${index}`);
          }}
          title={name}
          onPointerDown={center ? undefined : (e) => handlePointerDown(e, side, index)}
          onPointerMove={center ? undefined : handlePointerMove}
          onPointerUp={center ? undefined : handlePointerUp}
          onPointerCancel={center ? undefined : handlePointerCancel}
          onClick={(e) => handleChipClick(e, side, index, bead.id)}
          className={cn(
            'grid size-full place-items-center transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)]',
            dragging ? 'opacity-30' : 'hover:-translate-y-0.5',
            // A drag has to win the gesture from the row's own scrolling, or on
            // a touch screen the strip pans instead of the bead moving.
            !center && 'cursor-grab touch-none active:cursor-grabbing'
          )}
        >
          {src ? (
            <img
              src={src}
              alt={name}
              draggable={false}
              className="size-full transition-[filter] duration-300"
              // drop-shadow follows the cut-out silhouette, so focus glows
              // around the bead itself instead of drawing a box around it.
              style={marked ? { filter: `drop-shadow(0 0 5px ${INTENT_COLOR.select})` } : undefined}
            />
          ) : (
            <span className="size-8 rounded-full" style={{ background: fallback }} />
          )}
        </button>

        {/* Inset, so it can never collide with the neighbouring bead. Shown on
            hover for a mouse and on selection for a finger, which has no hover
            to reveal it with. */}
        <button
          aria-label={`Remove ${name}`}
          onClick={() => removeBead(side, index)}
          className={cn(
            'absolute top-0 right-0 grid size-5 place-items-center rounded-full text-white shadow-[0_1px_3px_rgba(0,0,0,0.5)]',
            'opacity-0 transition-opacity duration-150 group-hover/chip:opacity-100 focus-visible:opacity-100',
            selected && 'opacity-100'
          )}
          style={{ backgroundColor: INTENT_COLOR.remove }}
        >
          <X className="size-3" />
        </button>
      </motion.div>
    );
  };

  const renderArm = (side: Side) => {
    const beads = armOf(side);
    const nodes: ReactNode[] = [];
    // The far end of each arm is an append, not a gap between two beads.
    if (side === 'left') nodes.push(renderEndCap('left'));

    displayOrder(beads, side).forEach(({ bead, index }, d) => {
      // Same rule as the arm ends: a gap needs a bead on both sides. Beside an
      // empty pendant slot there is only the slot, and the slot is the target.
      // Both are still valid places to drop, so they exist as phantoms.
      const atArmEnd = side === 'left' && d === 0;
      const besideEmptyPendant = side === 'right' && d === 0 && !centerBead;
      nodes.push(renderSeam(side, d, atArmEnd || besideEmptyPendant));
      nodes.push(renderChip(side, index, bead));
    });

    if (side === 'right') {
      nodes.push(renderSeam(side, beads.length, true));
      nodes.push(renderEndCap('right'));
    } else if (beads.length > 0) {
      // An empty arm has no interior gap — the end cap already covers it.
      nodes.push(renderSeam(side, beads.length, !centerBead));
    }
    return nodes;
  };

  return (
    <div className="relative">
      {/* Outside the scroller, so it is still reachable once the pendant has
          been scrolled off. It only exists while there is somewhere to go. */}
      <button
        aria-label="Centre the pendant"
        onClick={() => recentre(reduceMotion ? 'auto' : 'smooth')}
        className={cn(
          'pointer-events-auto absolute top-1/2 left-1 z-10 grid size-8 -translate-y-1/2 place-items-center',
          'rounded-full bg-black/55 text-foreground/80 ring-1 ring-white/15 backdrop-blur-md',
          'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)] hover:text-foreground',
          offCentre ? 'opacity-100' : 'pointer-events-none scale-90 opacity-0'
        )}
      >
        <Crosshair className="size-4" />
      </button>

      <div
        ref={scrollerRef}
        className={cn(
          // pb leaves room for the centre mark, which hangs below the row and
          // would otherwise be clipped by this scroller's own overflow.
          'pointer-events-auto max-w-[min(94vw,68rem)] overflow-x-auto px-6 pb-5',
          // A long strand runs well past the viewport, so how far along you are
          // is real information — worth a slim thumb rather than a fade alone.
          '[scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.28)_transparent]',
          '[&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent',
          '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/25',
          '[&::-webkit-scrollbar-thumb:hover]:bg-white/40'
        )}
        onPointerEnter={() => setNearRow(true)}
        onPointerLeave={() => setNearRow(false)}
      >
        {/* An empty strand is still three slots, not a blank row: the two ends
            and the pendant are where a strand starts, so they are drawn from
            the first frame rather than appearing once something is already
            there. */}
        <div className="flex w-max min-w-full items-center justify-center">
          <AnimatePresence initial={false}>
            {renderArm('left')}

            {/* The pendant is the one fixed point on the strand — everything
                else is counted outward from it — so it is marked as such and
                is what the strip scrolls back to. */}
            <div key="pendant" ref={pendantRef} className="relative shrink-0">
              {/* One mark below the pendant rather than a line through it — a
                  line crosses the dashed ring while the pendant is empty and
                  reads as a glitch. It is the control as well as the mark: the
                  thing that says "centre is here" is the thing that takes you
                  back to it, with a hit area far larger than the tick. */}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      aria-label="Recentre the strand"
                      onClick={() => recentre(reduceMotion ? 'auto' : 'smooth')}
                      className="group/mark absolute -bottom-4 left-1/2 grid h-4 w-8 -translate-x-1/2 place-items-center"
                    >
                      <span className="h-2.5 w-0.5 rounded-full bg-foreground/45 transition-[background-color,height] duration-150 group-hover/mark:h-3 group-hover/mark:bg-foreground/85" />
                    </button>
                  }
                />
                <TooltipContent>Recentre</TooltipContent>
              </Tooltip>
              {centerBead ? (
                renderChip('center', 0, centerBead)
              ) : (
                <button
                  aria-label="Add a pendant"
                  disabled={!armed}
                  onClick={() => setCenterBead(activeBeadId)}
                  className="relative mx-1 grid size-12 shrink-0 place-items-center rounded-full border border-dashed border-white/25 text-muted-foreground transition-[color,border-color,opacity] duration-150 not-disabled:hover:border-white/45 not-disabled:hover:text-foreground disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              )}
            </div>

            {renderArm('right')}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
