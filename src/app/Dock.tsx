import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronUp, Palette } from 'lucide-react';
import { StrandStrip } from '@/strand/StrandStrip';
import { BeadPalette } from '@/beads/BeadPalette';

/**
 * Two bands with different jobs, so they get different surfaces. The strand is
 * the thing being made and sits straight on the studio sweep with nothing
 * behind it; the palette is a tool and sits in the same card the rest of the
 * page's controls use. The scrim that used to cover both was reading as a third
 * object, and it was eating the height the necklace hangs in.
 */
export function Dock() {
  const reduceMotion = useReducedMotion();
  const [stripOpen, setStripOpen] = useState(true);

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
        className="pointer-events-auto grid size-7 place-items-center rounded-full bg-card/80 text-muted-foreground ring-1 ring-border backdrop-blur transition-colors duration-150 hover:text-foreground"
      >
        {stripOpen ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
      </button>

      <div className="pointer-events-auto flex max-w-[min(94vw,66rem)] items-center gap-1 rounded-3xl border border-border bg-card/80 p-2 backdrop-blur">
        <BeadPalette />

        <span className="h-9 w-px shrink-0 bg-border" />

        <button
          aria-label="Add a bead type"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-border text-muted-foreground transition-colors duration-150 hover:border-foreground/40 hover:text-foreground"
        >
          <Palette className="size-4" />
        </button>
      </div>
    </div>
  );
}
