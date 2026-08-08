import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { StrandStrip } from '@/strand/StrandStrip';
import { BeadPalette } from '@/beads/BeadPalette';
import { usePaletteBeads, useProjects } from '@/projects/store';

/**
 * Two bands with different jobs, so they get different surfaces. The strand is
 * the thing being made and sits straight on the studio sweep with nothing
 * behind it; the palette is a tool and sits in the same card the rest of the
 * page's controls use. The scrim that used to cover both was reading as a third
 * object, and it was eating the height the necklace hangs in.
 *
 * The row shows this project's palette and nothing else `D8`. That split is the
 * only thing that lets the dock survive a library of 100 beads.
 */
export function Dock() {
  const reduceMotion = useReducedMotion();
  const [stripOpen, setStripOpen] = useState(true);
  const beads = usePaletteBeads();
  const setGalleryOpen = useProjects((s) => s.setGalleryOpen);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 pb-6">
      {/* Height, not opacity: folded away the strip has to stop taking room,
          or the dock keeps a hole where it used to be. */}
      <AnimatePresence initial={false}>
        {stripOpen && (
          <motion.div
            key="strip"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.33, 1, 0.68, 1] }}
            className="w-full overflow-hidden"
          >
            <div className="flex justify-center">
              <StrandStrip />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* On the centre line, under the strip's own centre mark, and outside the
          fold — a control that collapses the strip cannot live inside it, or
          there is nothing left to reopen it with. */}
      <button
        aria-label={stripOpen ? 'Hide the strand' : 'Show the strand'}
        aria-expanded={stripOpen}
        onClick={() => setStripOpen((open) => !open)}
        // The pill is 28px because that is all it needs to be seen; the pseudo
        // element takes the target to 40 without spending the height, and stays
        // inside the 8px gaps so it never overlaps the strip or the palette.
        className="pointer-events-auto relative grid size-7 place-items-center rounded-full bg-card/80 text-muted-foreground ring-1 ring-border backdrop-blur transition-colors duration-150 before:absolute before:-inset-1.5 before:content-[''] hover:text-foreground"
      >
        {stripOpen ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
      </button>

      <div className="pointer-events-auto flex max-w-[min(94vw,66rem)] items-center gap-1 rounded-3xl border border-border bg-card/80 p-2 backdrop-blur">
        {beads.length > 0 ? (
          <BeadPalette beads={beads} />
        ) : (
          // Not a dead end: the control that refills the dock is the next thing
          // to the right of this sentence.
          <p className="px-3 py-3 text-xs text-muted-foreground text-pretty">
            No beads in this project yet.
          </p>
        )}

        <span className="mr-1 h-9 w-px shrink-0 bg-border sm:mr-2" />

        {/* `+` rather than a palette glyph `D9`: what it opens is a place to add
            beads from, and a plus says that without a legend.

            The margin is measured, not chosen: a bead's silhouette lands 33px
            from the card's left edge — 8 of card padding, 12 of the palette's
            own scroll padding, and 13 of the transparent halo every cut-out
            preview carries. Against that, a plus hard on the 8px of padding was
            the one thing in the card touching an edge.

            On a phone that measurement is a bead: the row is only five wide,
            and the margin plus the button was costing it one of the five. */}
        <button
          aria-label="Open the bead gallery"
          onClick={() => setGalleryOpen(true)}
          className="mr-3 grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-border text-muted-foreground transition-[color,border-color,scale] duration-150 hover:border-foreground/40 hover:text-foreground active:scale-[0.96] sm:mr-6 sm:size-10"
        >
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
