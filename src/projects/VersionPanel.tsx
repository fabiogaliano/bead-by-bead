import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RotateCcw, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { StrandThumb } from './StrandThumb';
import { beadCount } from './types';
import { relativeTime } from './time';
import { useCurrentVersion, useHasUnpinnedWork, useLiveDesign, useProjects } from './store';

/**
 * The history of one project. Working sits at the top and the versions run
 * newest first `D14`, so the card nearest the eye is always the most recent
 * thing she did.
 *
 * A slide-over rather than another panel on the right: history is something she
 * consults and dismisses, and the wire behind it is what she is consulting it
 * about, so it must not take a permanent bite out of the workspace.
 */

const NOTICE_MS = 6000;

export function VersionPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const versions = useProjects((s) => s.versions);
  const restoreVersion = useProjects((s) => s.restoreVersion);
  const removeVersion = useProjects((s) => s.removeVersion);
  const notice = useProjects((s) => s.notice);
  const clearNotice = useProjects((s) => s.clearNotice);

  const live = useLiveDesign();
  const unpinned = useHasUnpinnedWork();
  const current = useCurrentVersion();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(clearNotice, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);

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
          {/* Dismisses on any click outside, so leaving costs no aim. */}
          <motion.button
            aria-label="Close history"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            onClick={onClose}
            className="pointer-events-auto fixed inset-0 z-30 cursor-default bg-black/25"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={slide}
            className="pointer-events-auto fixed inset-y-0 right-0 z-40 flex w-[21rem] flex-col border-l border-border bg-card/95 backdrop-blur-xl"
          >
            <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <h2 className="text-sm font-medium">History</h2>
              <button
                aria-label="Close history"
                onClick={onClose}
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </header>

            {notice && (
              <p className="border-b border-border/60 bg-primary/10 px-4 py-2.5 text-xs text-foreground/85">
                {notice}
              </p>
            )}

            <div className="flex flex-col gap-2 overflow-y-auto p-3">
              {/* Only when the wire holds something no version has. Once she
                  restores v1, the wire *is* v1 — drawing a second identical
                  card would invent a distinction that isn't there. */}
              {!current && (
                <article
                  className={cn(
                    'overflow-hidden rounded-xl border bg-background/40',
                    unpinned ? 'border-primary/45' : 'border-border'
                  )}
                >
                  <StrandThumb design={live} className="h-20 w-full px-3" />
                  <div className="flex items-center gap-2 border-t border-border/50 px-3 py-2">
                    <span className="flex-1 text-sm font-medium">Working</span>
                    {unpinned ? (
                      <span className="flex items-center gap-1.5 text-xs text-primary">
                        <span className="size-1.5 rounded-full bg-primary" />
                        not saved
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">empty wire</span>
                    )}
                  </div>
                </article>
              )}

              {versions.length === 0 && (
                <p className="px-1 py-3 text-xs leading-relaxed text-muted-foreground">
                  No versions yet. Press <span className="text-foreground">Save version</span> to
                  pin where you are. You can come back to it at any time.
                </p>
              )}

              {versions.map((version) => {
                const onWire = version.id === current?.id;

                return (
                  <article
                    key={version.id}
                    className={cn(
                      'group overflow-hidden rounded-xl border bg-background/40 transition-colors duration-150',
                      onWire ? 'border-primary/45' : 'border-border hover:border-white/25'
                    )}
                  >
                    <button
                      onClick={() => void restoreVersion(version.id)}
                      disabled={onWire}
                      aria-label={`Restore v${version.n}`}
                      className="block w-full cursor-pointer disabled:cursor-default"
                    >
                      <StrandThumb design={version.design} className="h-20 w-full px-3" />
                    </button>

                    <div className="flex items-center gap-1 border-t border-border/50 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">v{version.n}</span>
                        <span className="block truncate text-xs text-muted-foreground tabular-nums">
                          {beadCount(version.design)} beads · {relativeTime(version.createdAt)}
                        </span>
                      </div>

                      {/* Says where she is, and takes the place of a restore
                          control that would do nothing. "Current" rather than
                          anything more evocative: a version-history badge is
                          not the place to teach a new word. */}
                      {onWire ? (
                        <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                          Current
                        </span>
                      ) : (
                        <button
                          aria-label={`Restore v${version.n}`}
                          onClick={() => void restoreVersion(version.id)}
                          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-muted hover:text-foreground"
                        >
                          <RotateCcw className="size-3.5" />
                        </button>
                      )}

                      <button
                        aria-label={`Delete v${version.n}`}
                        onClick={() => void removeVersion(version.id)}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-muted hover:text-red-400"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
