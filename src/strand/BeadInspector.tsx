import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronsLeft, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Card, CardContent } from '@/ui/card';
import { Separator } from '@/ui/separator';
import { PanelTab } from '@/app/PanelTab';
import { useIsCompact } from '@/lib/viewport';
import { useProjects } from '@/projects/store';
import { useStore } from '@/store/useStore';
import { BeadControls } from './beadEditing';
import { useBeadSubject } from './useBeadSubject';

/**
 * The bead's size and width, beside the wire. On a phone these controls live in
 * the island under the mode pill instead `ModePill` — there is no room for a
 * panel over a 390px necklace, and the pill is already where the bead in hand
 * is named.
 */
export function BeadInspector() {
  const { instance, template, editing } = useBeadSubject();
  const selectBead = useStore((s) => s.selectBead);

  const open = useProjects((s) => s.inspectorOpen);
  const setOpen = useProjects((s) => s.setInspectorOpen);
  const compact = useIsCompact();
  const reduceMotion = useReducedMotion();

  const slide = reduceMotion
    ? { duration: 0 }
    : ({ type: 'spring', stiffness: 420, damping: 40 } as const);

  if (compact || !editing) return null;

  return (
    <AnimatePresence initial={false}>
      {open ? (
        // Anchored to the edge with the inset as padding rather than as
        // `left-6`, so `x: -100%` carries the card past the edge exactly — a
        // percentage offset measured off a `left-6` box leaves a visible sliver.
        <motion.div
          key="panel"
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={slide}
          className="absolute top-24 left-0 pl-6"
        >
          {/* Opaque for the same reason the settings panel is: a size you are
              judging against the strand behind it cannot be read through. */}
          <Card className="pointer-events-auto max-h-[calc(100dvh-18rem)] w-64 overflow-y-auto bg-card">
            <CardContent className="flex flex-col gap-5">
              {/* The same corner affordance the settings panel folds away with,
                  and in the card's own corner for the same reason: the cross
                  below it drops the selection, which is a different thing from
                  putting the panel away, and two round buttons sharing a row
                  read as a choice between two crosses. */}
              <div className="-mt-3 -mr-3 -mb-2 flex justify-end">
                <button
                  aria-label="Hide bead settings"
                  onClick={() => setOpen(false)}
                  className="grid size-7 place-items-center rounded-full text-muted-foreground ring-1 ring-border transition-colors duration-150 hover:bg-muted hover:text-foreground"
                >
                  <ChevronsLeft className="size-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{template.name}</span>
                {instance && (
                  <Button variant="ghost" size="icon-sm" onClick={() => selectBead(null)}>
                    <X />
                  </Button>
                )}
              </div>

              <Separator />

              <BeadControls />
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        // Only ever reached with a bead in hand or one selected: with neither,
        // the panel has no subject and the component renders nothing at all, so
        // there is no tab left over pointing at an empty panel.
        <PanelTab
          key="tab"
          side="left"
          label="Show bead settings"
          transition={slide}
          onClick={() => setOpen(true)}
        />
      )}
    </AnimatePresence>
  );
}
