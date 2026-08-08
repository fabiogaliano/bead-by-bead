import { Trash2, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Card, CardContent } from '@/ui/card';
import { Label } from '@/ui/label';
import { Separator } from '@/ui/separator';
import { Slider } from '@/ui/slider';
import { findBead } from '@/beads/registry';
import {
  BEAD_SIZE_MAX, BEAD_SIZE_MIN, BEAD_WIDTH_MAX, BEAD_WIDTH_MIN,
  useStore, type BeadConfig,
} from '@/store/useStore';

const PRESETS = [
  { label: 'S', factor: 0.75 },
  { label: 'M', factor: 1 },
  { label: 'L', factor: 1.4 },
  { label: 'XL', factor: 1.8 },
];

/**
 * Edits the selected bead when there is one, and otherwise the defaults of the
 * type loaded in the palette — so a shape can be dialled in before anything is
 * placed, not only after. Disarmed with nothing selected there is no subject to
 * edit, and the panel goes away rather than editing a type she did not load.
 */
export function BeadInspector() {
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);
  const selectedBeadId = useStore((s) => s.selectedBeadId);
  const selectBead = useStore((s) => s.selectBead);
  const setBeadSize = useStore((s) => s.setBeadSize);
  const setBeadWidth = useStore((s) => s.setBeadWidth);
  const removeSelected = useStore((s) => s.removeSelected);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const armed = useStore((s) => s.armed);
  const beadSizes = useStore((s) => s.beadSizes);
  const beadWidths = useStore((s) => s.beadWidths);
  const setTemplateSize = useStore((s) => s.setTemplateSize);
  const setTemplateWidth = useStore((s) => s.setTemplateWidth);

  const instance: BeadConfig | undefined =
    [...leftBeads, ...rightBeads, ...(centerBead ? [centerBead] : [])].find(
      (bead) => bead.id === selectedBeadId
    );

  const template = findBead(instance?.beadId ?? activeBeadId);
  const size = instance ? instance.size ?? 1 : beadSizes[template.id] ?? 1;
  const width = instance ? instance.width ?? 1 : beadWidths[template.id] ?? 1;

  /**
   * Both the bead in hand and the type it came from. Placing a bead selects it,
   * so every adjustment after the first one lands on an instance — and writing
   * only there meant the size she had just dialled in was forgotten the moment
   * she placed the next bead, which snapped back to the default she had moved
   * away from. A size chosen here is a decision about this kind of bead.
   */
  const applySize = (next: number) => {
    if (instance) setBeadSize(instance.id, next);
    setTemplateSize(instance?.beadId ?? template.id, next);
  };

  const applyWidth = (next: number) => {
    if (instance) setBeadWidth(instance.id, next);
    setTemplateWidth(instance?.beadId ?? template.id, next);
  };

  if (!instance && !armed) return null;

  return (
    <Card className="pointer-events-auto absolute top-24 left-6 w-64 bg-card/80 backdrop-blur">
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{template.name}</span>
            <span className="text-xs text-muted-foreground">
              {instance ? 'Selected bead' : 'Defaults for new beads'}
            </span>
          </div>
          {instance && (
            <Button variant="ghost" size="icon-sm" onClick={() => selectBead(null)}>
              <X />
            </Button>
          )}
        </div>

        <Separator />

        <Dimension
          label="Size"
          hint="across the wire"
          value={size}
          min={BEAD_SIZE_MIN}
          max={BEAD_SIZE_MAX}
          onChange={applySize}
        />

        {/* A charm hangs from a bail rather than threading, so it takes up the
            bail's footprint on the wire no matter how it is shaped. */}
        {!template.charm && (
          <Dimension
            label="Width"
            hint="along the wire"
            value={width}
            min={BEAD_WIDTH_MIN}
            max={BEAD_WIDTH_MAX}
            onChange={applyWidth}
          />
        )}

        {instance && (
          <>
            <Separator />
            {/* Removing used to mean entering a persistent destructive mode.
                It is now just an action on whatever is already in focus. */}
            <Button variant="ghost" size="sm" className="justify-between text-destructive" onClick={removeSelected}>
              <span className="flex items-center gap-1.5">
                <Trash2 /> Remove bead
              </span>
              <span className="text-xs text-muted-foreground">⌫</span>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Dimension({ label, hint, value, min, max, onChange }: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <Label>{label}</Label>
        <span className="text-[10px] text-muted-foreground/70">{hint}</span>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{value.toFixed(2)}x</span>
      </div>
      <Slider
        min={min}
        max={max}
        step={0.05}
        value={value}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
      />
      {/* 32px rather than 24: these are the panel's only discrete targets and
          they sit under a slider that is easy to nudge past the value you
          wanted, so they need to be worth aiming at. */}
      <div className="flex gap-1.5">
        {PRESETS.map((preset) => {
          // Presets are clamped per axis so Width, which runs further than Size,
          // still lands on its own extremes rather than short of them.
          const target = Math.min(Math.max(preset.factor, min), max);
          return (
            <Button
              key={preset.label}
              variant={Math.abs(value - target) < 0.025 ? 'secondary' : 'outline'}
              size="sm"
              className="flex-1 px-0 text-xs"
              onClick={() => onChange(target)}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
