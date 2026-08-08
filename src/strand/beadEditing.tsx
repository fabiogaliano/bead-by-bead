import { Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Label } from '@/ui/label';
import { Separator } from '@/ui/separator';
import { Slider } from '@/ui/slider';
import { cn } from '@/lib/utils';
import {
  BEAD_SIZE_MAX, BEAD_SIZE_MIN, BEAD_WIDTH_MAX, BEAD_WIDTH_MIN, useStore,
} from '@/store/useStore';
import { useBeadSubject } from './useBeadSubject';

const PRESETS = [
  { label: 'S', factor: 0.75 },
  { label: 'M', factor: 1 },
  { label: 'L', factor: 1.4 },
  { label: 'XL', factor: 1.8 },
];

/**
 * Size, width and removal — the same controls wherever they are shown. On a
 * wide window that is the panel beside the wire; on a phone it is the island
 * that grows out of the mode pill.
 */
export function BeadControls({ compact = false }: { compact?: boolean }) {
  const { instance, template, size, width } = useBeadSubject();
  const setBeadSize = useStore((s) => s.setBeadSize);
  const setBeadWidth = useStore((s) => s.setBeadWidth);
  const removeSelected = useStore((s) => s.removeSelected);
  const setTemplateSize = useStore((s) => s.setTemplateSize);
  const setTemplateWidth = useStore((s) => s.setTemplateWidth);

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

  return (
    <div className={cn('flex flex-col', compact ? 'gap-3' : 'gap-5')}>
      <Dimension
        label="Size"
        value={size}
        min={BEAD_SIZE_MIN}
        max={BEAD_SIZE_MAX}
        compact={compact}
        onChange={applySize}
      />

      {/* A charm hangs from a bail rather than threading, so it takes up the
          bail's footprint on the wire no matter how it is shaped. */}
      {!template.charm && (
        <Dimension
          label="Width"
          value={width}
          min={BEAD_WIDTH_MIN}
          max={BEAD_WIDTH_MAX}
          compact={compact}
          onChange={applyWidth}
        />
      )}

      {instance && (
        <>
          <Separator />
          {/* Removing used to mean entering a persistent destructive mode. It
              is now just an action on whatever is already in focus. */}
          <Button variant="ghost" size="sm" className="justify-between text-destructive" onClick={removeSelected}>
            <span className="flex items-center gap-1.5">
              <Trash2 /> Remove bead
            </span>
            {!compact && <span className="text-xs text-muted-foreground">⌫</span>}
          </Button>
        </>
      )}
    </div>
  );
}

function Dimension({ label, value, min, max, compact, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  compact: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className={cn('flex flex-col', compact ? 'gap-2' : 'gap-3')}>
      {/* In the island the name of the control is the quiet half of the row and
          the value is the half that moves, so the weight swaps over. */}
      <div className="flex items-baseline justify-between gap-2">
        <Label className={cn(compact && 'text-xs font-normal text-muted-foreground')}>{label}</Label>
        <span className={cn('text-xs tabular-nums', compact ? 'text-foreground' : 'text-muted-foreground')}>
          {value.toFixed(2)}x
        </span>
      </div>
      <Slider
        min={min}
        max={max}
        step={0.05}
        value={value}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
      />
      {/* 32px rather than 24: these are the only discrete targets here and they
          sit under a slider that is easy to nudge past the value you wanted, so
          they need to be worth aiming at.

          The island leaves them out. A thumb is the one pointer that does not
          overshoot a slider, and four sizes of the same idea is the row worth
          losing when the controls have to sit over the necklace itself. */}
      {!compact && (
        <div className="flex gap-1.5">
          {PRESETS.map((preset) => {
            // Presets are clamped per axis so Width, which runs further than
            // Size, still lands on its own extremes rather than short of them.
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
      )}
    </div>
  );
}
