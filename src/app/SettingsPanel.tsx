import { type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronsRight, SplitSquareHorizontal } from 'lucide-react';
import { PanelTab } from '@/app/PanelTab';
import { Card, CardContent } from '@/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/ui/collapsible';
import { Label } from '@/ui/label';
import { Separator } from '@/ui/separator';
import { Slider } from '@/ui/slider';
import { Switch } from '@/ui/switch';
import { BACKDROPS, findBackdrop } from '@/studio/backdrops';
import { cn } from '@/lib/utils';
import { useProjects } from '@/projects/store';
import { useStore } from '@/store/useStore';

const MATERIALS = [
  { id: 'Fishing Line', name: 'Fishing Line', preview: 'bg-gradient-to-r from-white/10 via-white/70 to-white/10' },
  { id: 'Silver', name: 'Silver Chain', preview: 'bg-gradient-to-r from-zinc-500 via-zinc-200 to-zinc-500' },
  { id: 'Gold', name: 'Gold Chain', preview: 'bg-gradient-to-r from-yellow-700 via-amber-300 to-yellow-700' },
  { id: 'Black Cord', name: 'Black Cord', preview: 'bg-gradient-to-r from-zinc-800 via-zinc-600 to-zinc-800' },
] as const;

export function SettingsPanel() {
  // Selector per field rather than the whole store: destructuring `useStore()`
  // subscribes to every key, so dragging a bead across the wire was re-rendering
  // the panel — and its twelve backdrop swatches — on each pointer frame.
  const wireThickness = useStore((s) => s.wireThickness);
  const setWireThickness = useStore((s) => s.setWireThickness);
  const wireLength = useStore((s) => s.wireLength);
  const setWireLength = useStore((s) => s.setWireLength);
  const wireType = useStore((s) => s.wireType);
  const setWireType = useStore((s) => s.setWireType);
  const backdropId = useStore((s) => s.backdropId);
  const setBackdrop = useStore((s) => s.setBackdrop);
  const mirrorMode = useStore((s) => s.mirrorMode);
  const toggleMirrorMode = useStore((s) => s.toggleMirrorMode);

  const open = useProjects((s) => s.settingsOpen);
  const setOpen = useProjects((s) => s.setSettingsOpen);
  const reduceMotion = useReducedMotion();

  const slide = reduceMotion
    ? { duration: 0 }
    : ({ type: 'spring', stiffness: 420, damping: 40 } as const);

  const material = MATERIALS.find((entry) => entry.id === wireType);

  return (
    <AnimatePresence initial={false}>
      {open ? (
        // Anchored to the viewport edge with the inset as padding rather than as
        // `right-6`, so `x: 100%` carries the card past the edge exactly — a
        // percentage offset measured off a `right-6` box leaves a visible sliver.
        <motion.div
          key="panel"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={slide}
          // Above the dock rather than beside it: on a phone the panel is long
          // enough to reach the strand strip, and the strip was drawing over it
          // for no better reason than coming later in the overlay.
          //
          // The inset goes on a phone too. A panel floating a few pixels off the
          // edge reads as something dropped on top of the screen; run into the
          // edge it reads as something the edge opened up into, which is what it
          // is — the same join the island makes with the pill.
          className="absolute top-24 right-0 z-20 sm:pr-6"
        >
          {/* Capped and scrollable: the panel now carries enough sections to run
              past the bottom of a short window and into the dock. */}
          {/* Opaque, like the island. Blur is a good enough backdrop for a pill
              carrying two words; behind a column of labels, sliders and six
              backdrop swatches it leaves the beads reading through the panel,
              and a swatch you judge by looking at it cannot have a necklace
              showing through it. */}
          <Card className="pointer-events-auto max-h-[calc(100dvh-18rem)] w-72 bg-card max-sm:rounded-r-none">
            {/* A corner affordance rather than a titled header: the panel is the
                only thing on this side of the wire, so naming it would cost a
                row and answer a question nobody is asking.

                Outside the scrolling half of the card rather than at the top of
                it: the way out of a panel cannot be a thing you have to scroll
                back up to find. */}
            <div className="-mt-3 -mb-4 flex justify-end px-3">
              <button
                aria-label="Hide settings"
                onClick={() => setOpen(false)}
                className="grid size-7 place-items-center rounded-full text-muted-foreground ring-1 ring-border transition-colors duration-150 hover:bg-muted hover:text-foreground"
              >
                <ChevronsRight className="size-3.5" />
              </button>
            </div>

            <CardContent className="flex min-h-0 flex-col gap-5 overflow-y-auto">
              {/* Mirror changes what every other control in here does to the strand,
                  so it sits above them rather than off in the opposite corner. It
                  stays out of the folds for the same reason: a setting the rest of
                  the panel depends on should never be one that is hidden. */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <SplitSquareHorizontal className="size-4 text-muted-foreground" />
                  <Label htmlFor="mirror-mode" className="text-sm">Mirror</Label>
                </div>
                <Switch id="mirror-mode" checked={mirrorMode} onCheckedChange={toggleMirrorMode} />
              </div>

              <Separator />

              <Section label="Wire">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <Label>Wire Thickness</Label>
                    <span className="text-xs text-muted-foreground tabular-nums">{wireThickness.toFixed(3)}</span>
                  </div>
                  <Slider
                    min={0.005}
                    max={0.06}
                    step={0.001}
                    value={wireThickness}
                    onValueChange={(value) => setWireThickness(Array.isArray(value) ? value[0] : value)}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <Label>Necklace Length</Label>
                    <span className="text-xs text-muted-foreground tabular-nums">{wireLength.toFixed(1)}x</span>
                  </div>
                  <Slider
                    min={0.5}
                    max={2.5}
                    step={0.1}
                    value={wireLength}
                    onValueChange={(value) => setWireLength(Array.isArray(value) ? value[0] : value)}
                  />
                </div>
              </Section>

              <Separator />

              <Section label="Wire Material" summary={material?.name}>
                <div className="flex flex-col gap-0.5">
                  {MATERIALS.map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => setWireType(entry.id)}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
                        wireType === entry.id
                          ? 'bg-muted text-foreground'
                          : 'text-muted-foreground hover:bg-muted/50'
                      )}
                    >
                      {entry.name}
                      <span className={cn('h-1 w-16 shrink-0 rounded-full ring-1 ring-white/10', entry.preview)} />
                    </button>
                  ))}
                </div>
              </Section>

              <Separator />

              {/* Swatches rather than a list: the backdrop is the one setting whose
                  value you judge by looking at it, not by reading its name. Folded
                  away there is nothing left to look at, so the name stands in. */}
              <Section label="Backdrop" summary={findBackdrop(backdropId).name}>
                {/* Six to a row, which lands the deep set on top and the soft set
                    below it without needing to label either. */}
                <div className="grid grid-cols-6 gap-1.5">
                  {BACKDROPS.map((backdrop) => {
                    const selected = backdropId === backdrop.id;

                    return (
                      // The ring is drawn on the button and the colour is inset
                      // inside it, so selecting a swatch never changes the box it
                      // occupies. A ring with an offset grew the selected one by
                      // 4px on every side, which both crowded its neighbours and
                      // pushed the leftmost swatch under the card's clip.
                      <button
                        key={backdrop.id}
                        title={backdrop.name}
                        aria-label={backdrop.name}
                        aria-pressed={selected}
                        onClick={() => setBackdrop(backdrop.id)}
                        // Inset, so the selection ring paints inside the button
                        // rather than 2px beyond it. The fold clips at its own box
                        // to animate its height, and an outward ring on an edge
                        // swatch falls outside that box and gets shaved.
                        //
                        // Explicit radii rather than the `rounded-*` scale: the
                        // theme's steps are sized for cards, and at `xl` (19.6px)
                        // they exceed half a 35px cell, which rounds the ring into
                        // a circle around a swatch that is not one. 13 outside and
                        // 8 inside stay concentric across the 5px inset.
                        className={cn(
                          'group grid h-9 place-items-center rounded-[13px] p-[5px] inset-ring-2 transition-[box-shadow,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)]',
                          selected ? 'inset-ring-foreground' : 'inset-ring-transparent hover:-translate-y-0.5'
                        )}
                      >
                        <span
                          className={cn(
                            'size-full rounded-[8px] ring-1 transition-[box-shadow] duration-150',
                            // The gap the ring reads against is the button's own
                            // padding, so a white ring stays visible even when the
                            // swatch it surrounds is pale.
                            selected ? 'ring-transparent' : 'ring-white/10 group-hover:ring-white/30'
                          )}
                          style={{ background: backdrop.swatch }}
                        />
                      </button>
                    );
                  })}
                </div>
              </Section>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <PanelTab
          key="tab"
          side="right"
          label="Show settings"
          transition={slide}
          onClick={() => setOpen(true)}
        />
      )}
    </AnimatePresence>
  );
}

/**
 * A fold in the panel. The summary is what the header is for: collapsed, a
 * section has to keep answering the question it exists to answer, or folding it
 * away costs more than the height it saves.
 */
function Section({ label, summary, children }: {
  label: string;
  summary?: string;
  children: ReactNode;
}) {
  return (
    <Collapsible defaultOpen className="flex flex-col">
      {/* The group sits on the trigger rather than the root: `aria-expanded` is
          the trigger's own attribute, and it is what turns the chevron. */}
      <CollapsibleTrigger className="group/section flex cursor-pointer items-center justify-between gap-2 text-left">
        {/* An eyebrow rather than a heading at the same size and weight as the
            controls under it, which left the panel reading as one flat list of
            labels. Same micro-header the bead picker groups its shelves with. */}
        <span className="text-[11px] leading-none font-medium tracking-[0.09em] text-muted-foreground uppercase">
          {label}
        </span>
        <span className="flex items-center gap-1.5">
          {summary && <span className="text-xs text-muted-foreground">{summary}</span>}
          <ChevronDown className="size-3.5 text-muted-foreground transition-transform duration-200 group-aria-expanded/section:rotate-180" />
        </span>
      </CollapsibleTrigger>

      {/* Base UI measures the panel and publishes the height as a variable, which
          is what makes this transition to a real number instead of to `auto`. */}
      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none data-ending-style:h-0 data-starting-style:h-0">
        <div className="flex flex-col gap-4 pt-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
