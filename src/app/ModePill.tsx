import { type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronUp, MousePointer2, X } from 'lucide-react';
import { Fillet, IslandPanel } from '@/app/island';
import { useIslandMorph } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useIsCompact } from '@/lib/viewport';
import { findBead } from '@/beads/registry';
import { useProjects } from '@/projects/store';
import { BeadControls } from '@/strand/beadEditing';
import { useBeadSubject } from '@/strand/useBeadSubject';
import { useStore } from '@/store/useStore';

/**
 * What a click on the strand is about to do. It reads as status rather than as
 * a control, so it belongs in the frame: sat between the strand and the palette
 * it was one more band of interface stacked under the necklace, and the space
 * it cost there is the space the strand needs to hang in.
 *
 * On a phone it is also where the bead's own controls come from. There is no
 * room beside a 390px necklace for the inspector panel, and no need for one:
 * the pill already names the bead in hand, so the controls unfold from under
 * it rather than arriving from an edge nothing else uses.
 */
export function ModePill() {
  const armed = useStore((s) => s.armed);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const pickBead = useStore((s) => s.pickBead);
  const selectBead = useStore((s) => s.selectBead);
  const hoveredBeadId = useStore((s) => s.hoveredBeadId);
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);

  const { instance, template, editing } = useBeadSubject();
  const compact = useIsCompact();
  const morph = useIslandMorph();

  // The same switch the inspector panel is folded away with on a wide window.
  // It is one decision — whether the bead's controls are showing — and it
  // should not depend on which of the two shapes that question is wearing.
  const showControls = useProjects((s) => s.inspectorOpen);
  const setShowControls = useProjects((s) => s.setInspectorOpen);
  // Both islands open into the same band of the frame, and the menu is the one
  // that was just asked for.
  const menuOpen = useProjects((s) => s.menuOpen);

  const island = compact && editing;
  const open = island && showControls && !menuOpen;

  const named = findBead(hoveredBeadId ?? activeBeadId);
  const label = hoveredBeadId ? named.name : armed ? named.name : island ? template.name : 'Inspecting';
  const isEmpty = !centerBead && leftBeads.length === 0 && rightBeads.length === 0;

  /** Puts the bead down, or lets go of the one being edited. */
  const dismiss = () => {
    if (!armed && instance) selectBead(null);
    else pickBead(activeBeadId);
  };

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-0 top-6 flex flex-col items-center gap-2',
        // Out of the menu's way while it is open, rather than sliced in half by
        // a panel that reaches across the same line.
        'transition-opacity duration-200',
        menuOpen && 'opacity-0'
      )}
    >
      {/* No layout animation on this column, deliberately. The panel's height is
          already animating, and a layout projection over the top of it measures
          the box once, at the start, then tweens to a number the height spring
          is still moving — so the two would agree for the first half of the
          open and argue for the rest of it. The height is the one animation;
          everything under it is in flow and comes along. */}
      <div
        // Both halves of the island measure off one width: the panel takes it,
        // and the pill leaves the panel's two top corners and their fillets out
        // of it, or the funnel has nothing to run along.
        style={{ '--island': 'min(20rem, calc(100vw - 8.5rem))' } as CSSProperties}
        className="pointer-events-auto flex max-w-[calc(100vw-3rem)] flex-col items-center"
      >
        <button
          onClick={dismiss}
          className={cn(
            // h-9 to share a horizon with the toolbar: they sit on the same line
            // of the frame, and 40 against 36 read as a near miss rather than as
            // a difference in rank.
            'relative z-10 flex h-9 max-w-full min-w-0 items-center gap-2 rounded-full px-4 text-sm font-medium',
            'transition-[background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
            // Held to the island's width whenever there is one, open or not:
            // measured off the panel it would otherwise resize under, a long
            // name would snap the pill wider at the moment the panel closes.
            island && 'max-w-[calc(var(--island)-4.5rem)]',
            armed
              ? 'bg-primary text-primary-foreground shadow-[0_2px_12px_rgba(0,0,0,0.45)]'
              : 'bg-card/80 text-foreground/80 ring-1 ring-border backdrop-blur hover:bg-card'
          )}
        >
          {!armed && !island && <MousePointer2 className="size-4 shrink-0" />}
          <span className="truncate">{label}</span>
          {/* The pill is already the unload control; the cross is what says so.
              It stays part of the same button rather than nesting a second one,
              since clicking anywhere on the pill does the same thing. */}
          {(armed || island) && <X className="size-3.5 shrink-0 opacity-45" />}

          {/* The fillets that make the two shapes one. Each is a 12px square of
              the panel's own colour with a 12px disc taken out of its outer
              corner, hung off the pill at the height the panel's top edge
              crosses it — which puts the arc tangent to the pill on one end and
              flat against that edge on the other. Drawn on the pill rather than
              on the panel because it is the pill whose width changes with the
              name in it. */}
          <Fillet side="left" edge="top" tab={36} seam={24} radius={12} shown={open} />
          <Fillet side="right" edge="top" tab={36} seam={24} radius={12} shown={open} />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            // Tucked under the pill rather than around it: a card that cleared
            // the pill on all four sides spent a band of empty surface on the
            // one thing in here that already has a shape of its own.
            //
            // The width stops short of both top corners — the pill may share
            // the toolbar's line, but the box that unfolds from it cannot sit
            // over the menu button or the settings tab either side of it.
            <IslandPanel
              key="controls"
              style={{ borderRadius: 20 }}
              className="-mt-3 w-[var(--island)]"
              contentClassName="px-4 pt-5 pb-4"
            >
              <BeadControls compact />
            </IslandPanel>
          )}
        </AnimatePresence>

        {/* Outside the fold — a control that collapses a panel cannot live
            inside it, or there is nothing left to reopen it with — but not
            detached from it either: it hangs off the bottom edge on the same
            two fillets the pill sits in, so the island reads as one shape with
            a tab at each end rather than as a card between two buttons. */}
        {island && (
          // The margin rides the same spring the panel's height is on: closed,
          // the handle stands clear of the pill; open, it sinks into the panel's
          // bottom edge, and the two have to arrive together or the join opens
          // and shuts a few pixels behind the box.
          <motion.button
            aria-label={open ? 'Hide bead settings' : 'Show bead settings'}
            aria-expanded={open}
            onClick={() => setShowControls(!showControls)}
            animate={{ marginTop: open ? -8 : 4 }}
            transition={morph}
            className={cn(
              // The pseudo element takes the target to 44px without spending
              // the height, which here is height over the necklace itself.
              'relative grid h-7 w-11 place-items-center rounded-full bg-card text-muted-foreground',
              "transition-colors duration-150 before:absolute before:-inset-2 before:content-[''] hover:text-foreground"
            )}
          >
            {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            <Fillet side="left" edge="bottom" tab={28} seam={8} radius={6} shown={open} />
            <Fillet side="right" edge="bottom" tab={28} seam={8} radius={6} shown={open} />
          </motion.button>
        )}
      </div>

      {isEmpty && (
        <p className="max-w-[calc(100vw-3rem)] rounded-full bg-card/70 px-3 py-1 text-center text-xs text-muted-foreground backdrop-blur">
          Pick a bead below, then click the wire to start the strand.
        </p>
      )}
    </div>
  );
}
