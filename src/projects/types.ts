import type { BeadTemplate } from '@/beads/library';
import type { Design } from '@/store/useStore';

/**
 * A bead she made, or one an AI made for her `D6`. Structurally a `BeadTemplate`
 * with provenance attached, so the renderer needs no second code path — it is
 * handed the same shape a built-in has.
 */
export interface CustomBead extends BeadTemplate {
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /**
   * `null` means every bead in the library. Slice 2 turns this into a real
   * subset; storing the field now keeps the record shape settled, so adding the
   * palette editor later needs no migration.
   */
  paletteIds: string[] | null;
  /** The live strand. Autosaved, and never a version until she pins one. */
  working: Design;
}

export interface Version {
  id: string;
  projectId: string;
  /**
   * 1-based and per project. Never reused, not even after a delete, so the
   * number she saw yesterday still means the same piece today.
   */
  n: number;
  note?: string;
  createdAt: number;
  design: Design;
}

/**
 * Identity of a piece, ignoring bead instance ids. Two designs with the same
 * signature look identical on the wire, which is what "nothing has changed
 * since the last version" has to mean — instance ids are reissued on every
 * load, so comparing them would call every restored design dirty.
 */
export const signatureOf = (design: Design): string =>
  JSON.stringify([
    design.leftBeads.map((b) => [b.beadId, b.size ?? 0, b.width ?? 0]),
    design.rightBeads.map((b) => [b.beadId, b.size ?? 0, b.width ?? 0]),
    design.centerBead ? [design.centerBead.beadId, design.centerBead.size ?? 0, design.centerBead.width ?? 0] : null,
    design.wireThickness,
    design.wireLength,
    design.wireType,
  ]);

export const beadCount = (design: Design): number =>
  design.leftBeads.length + design.rightBeads.length + (design.centerBead ? 1 : 0);
