import type { BeadTemplate } from '@/beads/library';
import { cn } from '@/lib/utils';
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

  return (
    <div
      className={cn(
        // Padding is the card's job now; what stays here is the room the
        // loaded bead needs to lift into and to sit its underline in.
        // min-w-0 or the row refuses to shrink below its content inside the
        // card's flex, and scrolls the card off the screen instead of itself.
        'flex min-w-0 items-end gap-1 overflow-x-auto px-3 pt-2 pb-1.5',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        '[mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-24px),transparent)]'
      )}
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
              loaded ? '-translate-y-1.5 opacity-100' : 'opacity-55 hover:opacity-100',
              isActive && !armed && 'opacity-100'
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
                back around a preview that was cut out to avoid one. */}
            <span
              className={cn(
                'absolute -bottom-1 h-1 rounded-full transition-[width,background-color] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
                loaded ? 'w-6 bg-primary' : isActive ? 'w-6 bg-muted-foreground/60' : 'w-0 bg-transparent'
              )}
            />
          </button>
        );
      })}

    </div>
  );
}
