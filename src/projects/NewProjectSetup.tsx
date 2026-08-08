import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/ui/button';
import { useBeadRegistry } from '@/beads/registry';
import { BeadPicker } from '@/beads/BeadPicker';
import { useProjects } from './store';

/**
 * The step between deciding to make a necklace and making it `D12`.
 *
 * It is a screen and not a panel over the wire, because there is no wire yet to
 * keep in view — and because the answer has to be confirmed. A sheet is
 * dismissed, and dismissing reads as backing out, not as committing. Starting a
 * piece deserves a button that says it is starting.
 *
 * The project is not written until she confirms. Cancelling here leaves nothing
 * behind, which is the difference between changing her mind and creating litter
 * she has to go and delete.
 */
export function NewProjectSetup() {
  const library = useBeadRegistry((s) => s.beads);
  const confirmNewProject = useProjects((s) => s.confirmNewProject);
  const cancelNewProject = useProjects((s) => s.cancelNewProject);
  const reduceMotion = useReducedMotion();

  const [picked, setPicked] = useState<Set<string>>(new Set());

  const toggle = (beadId: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(beadId)) next.delete(beadId);
      else next.add(beadId);
      return next;
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelNewProject();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelNewProject]);

  const enter = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.3, ease: [0.2, 0, 0, 1] as const },
      };

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-6 pt-10 sm:px-8">
        <motion.header {...enter} className="mb-6 flex shrink-0 items-start gap-4">
          <button
            aria-label="Back without making a necklace"
            onClick={cancelNewProject}
            className="mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.96]"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium tracking-tight text-balance">
              What is this necklace made of?
            </h1>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground text-pretty">
              Pick the beads you want on the bench. You can add more at any time.
            </p>
          </div>
        </motion.header>

        <BeadPicker selected={picked} onToggle={toggle} className="min-h-0 flex-1" />
      </div>

      {/* The footer is pinned rather than sitting under the beads, so the count
          and the way forward stay put while the shelves scroll past them. */}
      <motion.footer
        {...enter}
        className="shrink-0 border-t border-border/60 bg-card/60 backdrop-blur"
      >
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4 sm:px-8">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground tabular-nums">
            {picked.size === 0
              ? 'No beads picked yet.'
              : `${picked.size} of ${library.length} picked`}
          </p>

          {/* Everything, for when the answer is "I do not know yet". Without it
              the only route to a full bench is twelve clicks. */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setPicked((current) =>
                current.size === library.length
                  ? new Set()
                  : new Set(library.map((bead) => bead.id))
              )
            }
          >
            {picked.size === library.length ? 'Clear all' : 'Select all'}
          </Button>

          {/* Disabled rather than hidden, so the requirement is visible before
              she goes looking for the way on. An empty bench is the dead end the
              original D12 warned about, and this is where it gets caught. */}
          <Button
            disabled={picked.size === 0}
            onClick={() => void confirmNewProject([...picked])}
          >
            Start necklace
          </Button>
        </div>
      </motion.footer>
    </div>
  );
}
