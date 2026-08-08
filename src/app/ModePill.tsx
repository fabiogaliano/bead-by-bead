import { MousePointer2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { findBead } from '@/beads/registry';
import { useStore } from '@/store/useStore';

/**
 * What a click on the strand is about to do. It reads as status rather than as
 * a control, so it belongs in the frame: sat between the strand and the palette
 * it was one more band of interface stacked under the necklace, and the space
 * it cost there is the space the strand needs to hang in.
 */
export function ModePill() {
  const armed = useStore((s) => s.armed);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const pickBead = useStore((s) => s.pickBead);
  const hoveredBeadId = useStore((s) => s.hoveredBeadId);
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);

  const named = findBead(hoveredBeadId ?? activeBeadId);
  const label = hoveredBeadId ? named.name : armed ? named.name : 'Inspecting';
  const isEmpty = !centerBead && leftBeads.length === 0 && rightBeads.length === 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-6 flex flex-col items-center gap-2">
      <button
        onClick={() => pickBead(activeBeadId)}
        className={cn(
          // h-9 to share a horizon with the toolbar: they sit on the same line
          // of the frame, and 40 against 36 read as a near miss rather than as
          // a difference in rank.
          'pointer-events-auto flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium',
          'transition-[background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
          armed
            ? 'bg-primary text-primary-foreground shadow-[0_2px_12px_rgba(0,0,0,0.45)]'
            : 'bg-card/80 text-foreground/80 ring-1 ring-border backdrop-blur hover:bg-card'
        )}
      >
        {!armed && <MousePointer2 className="size-4 shrink-0" />}
        <span className="whitespace-nowrap">{label}</span>
        {/* The pill is already the unload control; the cross is what says so.
            It stays part of the same button rather than nesting a second one,
            since clicking anywhere on the pill does the same thing. */}
        {armed && <X className="size-3.5 shrink-0 opacity-45" />}
      </button>

      {isEmpty && (
        <p className="rounded-full bg-card/70 px-3 py-1 text-center text-xs text-muted-foreground backdrop-blur">
          Pick a bead below, then click the wire to start the strand.
        </p>
      )}
    </div>
  );
}
