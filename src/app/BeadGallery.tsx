import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBeadRegistry } from '@/beads/registry';
import { BeadPicker } from '@/beads/BeadPicker';
import { usePaletteIds, useProjects } from '@/projects/store';
import { useStore } from '@/store/useStore';

/**
 * Editing the palette of a necklace that already exists, as a sheet over the
 * wire `D9`. The wire stays visible behind it because the question she is
 * answering — does this bead belong in this necklace — is about the thing on
 * the wire.
 *
 * Choosing the palette of a *new* necklace is a different job and gets its own
 * screen `D12`. This one edits in place: every toggle is already saved, so the
 * sheet closes rather than confirming.
 *
 * It lives in `app/` rather than `beads/` because it reads the project palette,
 * and `beads/` may not depend on `projects/`.
 */

export function BeadGallery({ open, onClose }: { open: boolean; onClose: () => void }) {
  const library = useBeadRegistry((s) => s.beads);
  const inPalette = usePaletteIds();
  const toggle = useProjects((s) => s.togglePaletteBead);
  const reduceMotion = useReducedMotion();

  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);

  const onStrand = useMemo(() => {
    const used = new Set<string>();
    for (const bead of [...leftBeads, ...rightBeads]) used.add(bead.beadId);
    if (centerBead) used.add(centerBead.beadId);
    return used;
  }, [leftBeads, rightBeads, centerBead]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const slide = reduceMotion
    ? { duration: 0 }
    : ({ type: 'spring', stiffness: 420, damping: 40 } as const);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            aria-label="Close the bead gallery"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            onClick={onClose}
            className="pointer-events-auto fixed inset-0 z-30 cursor-default bg-black/25"
          />

          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Bead gallery"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={slide}
            className={cn(
              'pointer-events-auto fixed inset-x-0 bottom-0 z-40 mx-auto flex max-h-[72vh] w-full',
              'max-w-[min(96vw,66rem)] flex-col rounded-t-3xl border border-b-0 border-border',
              'bg-card/95 px-5 pb-6 backdrop-blur-xl'
            )}
          >
            <header className="flex shrink-0 items-center gap-3 pt-4 pb-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-medium text-balance">Bead Gallery</h2>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {inPalette.size} of {library.length} in this project
                </p>
              </div>
              <button
                aria-label="Close the bead gallery"
                onClick={onClose}
                className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </header>

            <BeadPicker
              selected={inPalette}
              onToggle={(beadId) => void toggle(beadId)}
              onStrand={onStrand}
              className="min-h-0 flex-1"
            />
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
