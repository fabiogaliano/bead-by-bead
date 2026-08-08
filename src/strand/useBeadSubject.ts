import { findBead } from '@/beads/registry';
import { useStore, type BeadConfig } from '@/store/useStore';

/**
 * The bead the size controls are pointed at: the selected one when there is
 * one, and otherwise the type loaded in the palette — so a shape can be dialled
 * in before anything is placed, not only after.
 */
export function useBeadSubject() {
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);
  const selectedBeadId = useStore((s) => s.selectedBeadId);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const armed = useStore((s) => s.armed);
  const beadSizes = useStore((s) => s.beadSizes);
  const beadWidths = useStore((s) => s.beadWidths);

  const instance: BeadConfig | undefined =
    [...leftBeads, ...rightBeads, ...(centerBead ? [centerBead] : [])].find(
      (bead) => bead.id === selectedBeadId
    );

  const template = findBead(instance?.beadId ?? activeBeadId);

  return {
    instance,
    template,
    size: instance ? instance.size ?? 1 : beadSizes[template.id] ?? 1,
    width: instance ? instance.width ?? 1 : beadWidths[template.id] ?? 1,
    /** Nothing to edit with neither a bead in hand nor one selected. */
    editing: Boolean(instance) || armed,
  };
}
