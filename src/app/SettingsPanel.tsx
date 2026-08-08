import { SplitSquareHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/ui/card';
import { Label } from '@/ui/label';
import { Separator } from '@/ui/separator';
import { Slider } from '@/ui/slider';
import { Switch } from '@/ui/switch';
import { BACKDROPS } from '@/studio/backdrops';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';

const MATERIALS = [
  { id: 'Fishing Line', name: 'Fishing Line', preview: 'bg-gradient-to-r from-white/10 via-white/70 to-white/10' },
  { id: 'Silver', name: 'Silver Chain', preview: 'bg-gradient-to-r from-zinc-500 via-zinc-200 to-zinc-500' },
  { id: 'Gold', name: 'Gold Chain', preview: 'bg-gradient-to-r from-yellow-700 via-amber-300 to-yellow-700' },
  { id: 'Black Cord', name: 'Black Cord', preview: 'bg-gradient-to-r from-zinc-800 via-zinc-600 to-zinc-800' },
] as const;

export function SettingsPanel() {
  const {
    wireThickness, setWireThickness,
    wireLength, setWireLength,
    wireType, setWireType,
    backdropId, setBackdrop,
    mirrorMode, toggleMirrorMode,
  } = useStore();

  return (
    // Capped and scrollable: the panel now carries enough sections to run past
    // the bottom of a short window and into the dock.
    <Card className="pointer-events-auto absolute top-24 right-6 max-h-[calc(100dvh-18rem)] w-72 overflow-y-auto bg-card/80 backdrop-blur">
      <CardContent className="flex flex-col gap-6">
        {/* Mirror changes what every other control in here does to the strand,
            so it sits above them rather than off in the opposite corner. */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SplitSquareHorizontal className="size-4 text-muted-foreground" />
            <Label htmlFor="mirror-mode" className="text-sm">Mirror</Label>
          </div>
          <Switch id="mirror-mode" checked={mirrorMode} onCheckedChange={toggleMirrorMode} />
        </div>

        <Separator />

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

        <Separator />

        <div className="flex flex-col gap-2">
          <Label>Wire Material</Label>
          <div className="flex flex-col gap-0.5">
            {MATERIALS.map((material) => (
              <button
                key={material.id}
                onClick={() => setWireType(material.id)}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
                  wireType === material.id
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50'
                )}
              >
                {material.name}
                <span className={cn('h-1 w-16 shrink-0 rounded-full ring-1 ring-white/10', material.preview)} />
              </button>
            ))}
          </div>
        </div>

        <Separator />

        {/* Swatches rather than a list: the backdrop is the one setting whose
            value you judge by looking at it, not by reading its name. */}
        <div className="flex flex-col gap-2">
          <Label>Backdrop</Label>
          {/* Six to a row, which lands the deep set on top and the soft set
              below it without needing to label either. */}
          <div className="grid grid-cols-6 gap-1.5">
            {BACKDROPS.map((backdrop) => (
              <button
                key={backdrop.id}
                title={backdrop.name}
                aria-label={backdrop.name}
                aria-pressed={backdropId === backdrop.id}
                onClick={() => setBackdrop(backdrop.id)}
                className={cn(
                  'h-8 rounded-lg transition-[box-shadow,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)]',
                  backdropId === backdrop.id
                    // Offset so the ring sits on the card rather than on the
                    // swatch — a white ring is invisible against a pale one.
                    ? 'ring-2 ring-foreground ring-offset-2 ring-offset-card'
                    : 'ring-1 ring-white/10 hover:-translate-y-0.5 hover:ring-white/30'
                )}
                style={{ background: backdrop.swatch }}
              />
            ))}
          </div>
        </div>

      </CardContent>
    </Card>
  );
}
