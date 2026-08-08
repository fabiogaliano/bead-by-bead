import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BeadTemplate } from '@/beads/library';
import { useBeadRegistry } from '@/beads/registry';
import { useBeadThumbnails } from '@/beads/useBeadThumbnails';
import {
  COLOR_LABELS, COLOR_SWATCHES, MATERIAL_LABELS, NO_FILTER,
  groupByRole, matches, presentFacets, type BeadFilter,
} from '@/beads/facets';

/**
 * Browse the whole library: role groups the shelves, the chips narrow across
 * all of them at once `D7`. A card is a checkbox and nothing else.
 *
 * It knows nothing about projects. Both callers — the gallery sheet and the new
 * necklace step — hand it a set of ids and a toggle, which is what lets the
 * same browsing live in a panel and in a full screen without being written
 * twice. `beads/` may not read `projects/`, so this is also the only shape it
 * could take.
 */

export function BeadPicker({ selected, onToggle, onStrand, className }: {
  selected: Set<string>;
  onToggle: (beadId: string) => void;
  /** Beads on the wire right now. Marked, so removing one is never blind. */
  onStrand?: Set<string>;
  className?: string;
}) {
  const library = useBeadRegistry((s) => s.beads);
  const thumbnails = useBeadThumbnails();
  const reduceMotion = useReducedMotion();
  const [filter, setFilter] = useState<BeadFilter>(NO_FILTER);

  const facets = useMemo(() => presentFacets(library), [library]);
  const groups = useMemo(
    () => groupByRole(library.filter((bead) => matches(bead, filter))),
    [library, filter]
  );

  /** Split and staggered, so the surface arrives in parts rather than as a slab. */
  const part = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay, ease: [0.2, 0, 0, 1] as const },
        };

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <motion.div {...part(0.04)} className="flex shrink-0 flex-col gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip
            active={filter.material === null}
            onClick={() => setFilter((f) => ({ ...f, material: null }))}
          >
            All
          </Chip>
          {facets.materials.map((material) => (
            <Chip
              key={material}
              active={filter.material === material}
              onClick={() =>
                setFilter((f) => ({ ...f, material: f.material === material ? null : material }))
              }
            >
              {MATERIAL_LABELS[material]}
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Chip
            active={filter.color === null}
            onClick={() => setFilter((f) => ({ ...f, color: null }))}
          >
            Any colour
          </Chip>
          {facets.colors.map((color) => (
            <Chip
              key={color}
              active={filter.color === color}
              onClick={() => setFilter((f) => ({ ...f, color: f.color === color ? null : color }))}
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full outline outline-black/10"
                style={{ background: COLOR_SWATCHES[color] }}
              />
              {COLOR_LABELS[color]}
            </Chip>
          ))}
        </div>
      </motion.div>

      <motion.div {...part(0.1)} className="flex flex-col gap-6 overflow-y-auto pb-2">
        {groups.length === 0 ? (
          // Never a dead end: the way out is the thing that got her here.
          <div className="flex flex-col items-start gap-3 py-8">
            <p className="text-sm text-muted-foreground">No beads match those filters.</p>
            <button
              onClick={() => setFilter(NO_FILTER)}
              className="rounded-full bg-muted px-3.5 py-2 text-xs font-medium transition-colors duration-150 hover:bg-muted/70"
            >
              Clear filters
            </button>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.role} className="flex flex-col gap-2.5">
              <h3 className="text-[11px] font-medium tracking-[0.09em] text-muted-foreground uppercase">
                {group.label}
                <span className="ml-2 tabular-nums opacity-60">{group.beads.length}</span>
              </h3>

              <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2">
                {group.beads.map((bead) => (
                  <BeadCard
                    key={bead.id}
                    bead={bead}
                    thumbnail={thumbnails[bead.id]}
                    chosen={selected.has(bead.id)}
                    // Reserved only when there is a strand to be on. On the new
                    // necklace step there is no wire yet, so the slot would be
                    // empty on every card and just add height.
                    showUsed={onStrand !== undefined}
                    used={onStrand?.has(bead.id) ?? false}
                    onToggle={() => onToggle(bead.id)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </motion.div>
    </div>
  );
}

function Chip({ active, onClick, children }: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium',
        'transition-[background-color,color,box-shadow,scale] duration-150 active:scale-[0.96]',
        active
          ? 'bg-foreground text-background'
          : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      {children}
    </button>
  );
}

/**
 * The card is the control. Picked, it sits up lit with a tick; unpicked it
 * recedes and offers a plus. Both are one click from the other, so it asks
 * nothing before it acts.
 */
function BeadCard({ bead, thumbnail, chosen, used, showUsed, onToggle }: {
  bead: BeadTemplate;
  thumbnail?: string;
  chosen: boolean;
  used: boolean;
  showUsed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-pressed={chosen}
      aria-label={chosen ? `Remove ${bead.name} from this project` : `Add ${bead.name} to this project`}
      onClick={onToggle}
      className={cn(
        'group relative flex flex-col items-center gap-1 rounded-2xl border p-2 pt-3',
        'transition-[background-color,border-color,scale] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
        'active:scale-[0.96]',
        chosen
          ? 'border-primary/45 bg-primary/8'
          : 'border-border/60 bg-background/25 hover:border-border hover:bg-background/50'
      )}
    >
      {/* Both states share the slot, so the tick and the plus swap in place
          rather than shifting the card's contents. */}
      <span
        className={cn(
          'absolute top-1.5 right-1.5 grid size-4 place-items-center rounded-full',
          'transition-[background-color,color] duration-150',
          chosen
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted/70 text-muted-foreground opacity-0 group-hover:opacity-100'
        )}
      >
        {chosen ? <Check className="size-2.5" strokeWidth={3.5} /> : <Plus className="size-2.5" strokeWidth={3} />}
      </span>

      {thumbnail ? (
        <img
          src={thumbnail}
          alt=""
          draggable={false}
          className={cn(
            'size-12 transition-opacity duration-200',
            chosen ? 'opacity-100' : 'opacity-45 group-hover:opacity-85'
          )}
        />
      ) : (
        <span
          className={cn('size-9 rounded-full transition-opacity duration-200', chosen ? 'opacity-100' : 'opacity-45')}
          style={{ background: bead.swatch ?? bead.color }}
        />
      )}

      <span className="line-clamp-2 w-full text-center text-[11px] leading-tight text-pretty">
        {bead.name}
      </span>

      {/* Pushed to the card's floor and reserved whether or not it is filled, so
          a one-line name and a two-line name still line their captions up. */}
      {showUsed && (
        <span className="mt-auto h-3.5 text-[9px] leading-tight tracking-wide text-muted-foreground/80 uppercase">
          {used ? 'on strand' : ''}
        </span>
      )}
    </button>
  );
}
