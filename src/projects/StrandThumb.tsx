import { findBead } from '@/beads/registry';
import { useBeadThumbnails } from '@/beads/useBeadThumbnails';
import { cn } from '@/lib/utils';
import type { BeadConfig, Design } from '@/store/useStore';

/**
 * The necklace unrolled and shrunk: outermost left, in through the pendant, out
 * to the outermost right. It reuses the palette thumbnails rather than
 * photographing the canvas, so a card costs nothing to draw and can never fall
 * out of step with the beads it claims to show `D10`.
 */

const displayBeads = (design: Design): Array<{ bead: BeadConfig; centre: boolean }> => [
  ...[...design.leftBeads].reverse().map((bead) => ({ bead, centre: false })),
  ...(design.centerBead ? [{ bead: design.centerBead, centre: true }] : []),
  ...design.rightBeads.map((bead) => ({ bead, centre: false })),
];

export function StrandThumb({ design, className }: { design: Design; className?: string }) {
  const thumbnails = useBeadThumbnails();
  const beads = displayBeads(design);

  if (beads.length === 0) {
    return (
      <div className={cn('flex items-center justify-center', className)}>
        <span className="h-px w-24 bg-white/15" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center overflow-hidden',
        // A long strand runs past the card. Fading the ends says "it continues"
        // instead of chopping a bead in half at the edge.
        '[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)]',
        className
      )}
    >
      {beads.map(({ bead, centre }) => {
        const template = findBead(bead.beadId);
        const src = thumbnails[bead.beadId];
        return src ? (
          <img
            key={bead.id}
            src={src}
            alt=""
            draggable={false}
            className={cn('-mx-px shrink-0', centre ? 'size-8' : 'size-6')}
          />
        ) : (
          <span
            key={bead.id}
            className={cn('-mx-px shrink-0 rounded-full', centre ? 'size-5' : 'size-4')}
            style={{ background: template.swatch ?? template.color }}
          />
        );
      })}
    </div>
  );
}
