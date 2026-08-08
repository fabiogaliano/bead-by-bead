import { create } from 'zustand';
import { BEAD_LIBRARY, migrateTemplate, type BeadTemplate } from './library';

/**
 * Every bead she owns: the ones that ship with the app plus the ones stored in
 * IndexedDB, merged at read time `D6`.
 *
 * The merged list is mirrored into a plain module-level Map because `findBead`
 * is called from inside the render loop — `Bead.tsx` and `Wire.tsx` resolve a
 * template on every frame the solver runs. A hook there would be wrong and an
 * `await` would be impossible, so the read has to be synchronous and free.
 *
 * The Map is only ever written by `setCustomBeads`, which `projects/store.ts`
 * calls once during `init()`, before `ready` flips and the first frame is drawn.
 * Nothing renders against a half-built registry.
 */

const build = (custom: BeadTemplate[]): BeadTemplate[] => {
  // Custom last, so an id collision resolves to hers. A collision should not
  // happen — an edited built-in is saved under a fresh id — but if one ever
  // does, one bead with two definitions is worse than losing the built-in.
  const merged = new Map<string, BeadTemplate>();
  // Custom beads are stored as whole templates, so ones saved before the
  // acrylic taxonomy still carry the old finish names. This is the boundary
  // every bead crosses, so it is the one place that has to know.
  for (const template of [...BEAD_LIBRARY, ...custom.map(migrateTemplate)]) {
    merged.set(template.id, template);
  }
  return [...merged.values()];
};

let index = new Map(BEAD_LIBRARY.map((template) => [template.id, template]));

interface BeadRegistryState {
  /** Built-in plus custom, in that order. */
  beads: BeadTemplate[];
  setCustomBeads: (custom: BeadTemplate[]) => void;
}

export const useBeadRegistry = create<BeadRegistryState>((set) => ({
  beads: BEAD_LIBRARY,
  setCustomBeads: (custom) => {
    const beads = build(custom);
    index = new Map(beads.map((template) => [template.id, template]));
    set({ beads });
  },
}));

/**
 * The template for an id. Falls back to the first built-in rather than throwing,
 * because a strand saved against a bead that has since been deleted must still
 * open — a missing bead is a wrong bead, not a lost necklace.
 */
export const findBead = (id: string): BeadTemplate => index.get(id) ?? BEAD_LIBRARY[0];

/** The whole library, for callers outside React. */
export const allBeads = (): BeadTemplate[] => [...index.values()];
