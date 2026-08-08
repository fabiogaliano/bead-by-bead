import { create } from 'zustand';
import { BACKDROPS } from '@/studio/backdrops';
import { generateId } from '@/lib/id';

export interface BeadConfig {
  id: string; // instance ID
  beadId: string; // template ID from BEAD_LIBRARY
  /** Diameter across the wire. The drilled hole stays fixed so any size still threads. */
  size?: number;
  /** How much of the wire the bead eats, independent of its diameter. */
  width?: number;
}

export const BEAD_SIZE_MIN = 0.5;
export const BEAD_SIZE_MAX = 2;
export const BEAD_WIDTH_MIN = 0.5;
export const BEAD_WIDTH_MAX = 2.5;

export type Side = 'left' | 'right';

/** The editable content of the necklace — everything undo restores. */
export interface Strand {
  leftBeads: BeadConfig[];
  rightBeads: BeadConfig[];
  centerBead: BeadConfig | null;
}

export type WireType = 'Fishing Line' | 'Silver' | 'Gold' | 'Black Cord';

/**
 * What gets saved, restored and compared. The wire settings belong in here with
 * the beads: the same sequence on a gold chain and on black cord is not the
 * same necklace, so a version that dropped them would restore incomplete.
 *
 * Backdrop and Mirror are deliberately outside. One is how the workshop is lit
 * and the other is how she edits — neither is a property of the piece.
 */
export interface Design extends Strand {
  wireThickness: number;
  wireLength: number;
  wireType: WireType;
}

/**
 * What a click on the strand would do, published before it happens. It lives in
 * the store rather than in each bead because the wire has to act on it: an
 * insert reserves a slot in the layout so the strand physically parts, which is
 * what tells inserting apart from replacing without relying on a colour key.
 */
export interface HoverIntent {
  instanceId: string;
  /**
   * `pendant` is the innermost gap while the centre slot is empty. Under Mirror
   * an insert lands one bead per arm, so at that position it would straddle the
   * centre with a pair — but the exact centre is a single slot, and that slot is
   * the pendant.
   */
  kind: 'replace' | 'insert' | 'remove' | 'pendant';
  side: Side | 'center';
  /** Splice index for an insert; the bead's own index otherwise. */
  index: number;
}

interface AppState extends Design {
  activeBeadId: string;
  /**
   * Whether the palette selection is loaded. Armed, a click on the strand
   * places or replaces; disarmed, it only selects. This replaces the old
   * four-way click mode: the one piece of state a click depends on now lives
   * on the palette, where the eye already is.
   */
  armed: boolean;
  mirrorMode: boolean;
  selectedBeadId: string | null;
  hoverIntent: HoverIntent | null;
  /** Palette swatch under the cursor, previewed by the mode pill's label. */
  hoveredBeadId: string | null;
  /** Default size and width per template, applied to every bead placed from the palette. */
  beadSizes: Record<string, number>;
  beadWidths: Record<string, number>;
  /** The surround everything is shot against. Not part of the strand, so not undone. */
  backdropId: string;

  past: Strand[];
  future: Strand[];
  /** Identifies the run of edits the top of the undo stack belongs to. */
  historyTag: string | null;

  pickBead: (beadId: string) => void;
  disarm: () => void;
  selectBead: (id: string | null) => void;
  setHoverIntent: (next: HoverIntent | null) => void;
  setHoveredBeadId: (beadId: string | null) => void;
  setBeadSize: (id: string, size: number) => void;
  setBeadWidth: (id: string, width: number) => void;
  setTemplateSize: (beadId: string, size: number) => void;
  setTemplateWidth: (beadId: string, width: number) => void;
  setWireThickness: (thickness: number) => void;
  setWireLength: (length: number) => void;
  setWireType: (type: WireType) => void;
  setBackdrop: (id: string) => void;
  toggleMirrorMode: () => void;
  addBead: (side: Side, beadId: string) => void;
  setCenterBead: (beadId: string | null) => void;
  replaceBead: (side: Side, index: number, beadId: string) => void;
  insertBead: (side: Side, index: number, beadId: string) => void;
  removeBead: (side: Side | 'center', index: number) => void;
  removeSelected: () => void;
  moveBead: (side: Side, from: number, to: number) => void;
  undo: () => void;
  redo: () => void;
  /** Swaps the whole piece out: opening a project, or restoring a version. */
  loadDesign: (design: Design) => void;
}

export const DEFAULT_DESIGN: Design = {
  leftBeads: [],
  rightBeads: [],
  centerBead: null,
  wireThickness: 0.005,
  wireLength: 0.8,
  wireType: 'Black Cord',
};

/** Reads the saveable piece out of the editor. */
export const designOf = (state: AppState): Design => ({
  leftBeads: state.leftBeads,
  rightBeads: state.rightBeads,
  centerBead: state.centerBead,
  wireThickness: state.wireThickness,
  wireLength: state.wireLength,
  wireType: state.wireType,
});

const HISTORY_LIMIT = 60;

const strandOf = (state: Strand): Strand => ({
  leftBeads: state.leftBeads,
  rightBeads: state.rightBeads,
  centerBead: state.centerBead,
});

type Edit = Partial<Strand> & { selectedBeadId?: string | null };

/**
 * Wraps a strand change so it lands on the undo stack. A `tag` coalesces a run
 * of related edits into one step — dragging the size slider should cost one
 * undo, not eighty — by leaving the existing top of the stack in place.
 */
const edit = (state: AppState, next: Edit, tag?: string) => ({
  ...next,
  // The strand just moved, so any previewed gap belongs to the old arrangement.
  hoverIntent: null,
  past:
    tag && tag === state.historyTag
      ? state.past
      : [...state.past, strandOf(state)].slice(-HISTORY_LIMIT),
  future: [] as Strand[],
  historyTag: tag ?? null,
});

/** A fresh instance carrying whatever defaults the palette has dialled in. */
const newBead = (state: AppState, beadId: string): BeadConfig => ({
  id: generateId(),
  beadId,
  size: state.beadSizes[beadId],
  width: state.beadWidths[beadId],
});

/**
 * Applies a patch to one bead wherever it lives, mirroring it onto the opposite
 * arm when Mirror is on so a symmetric strand stays symmetric.
 */
const applyToInstance = (state: AppState, id: string, patch: Partial<BeadConfig>, tag: string) => {
  if (state.centerBead?.id === id) {
    return edit(state, { centerBead: { ...state.centerBead, ...patch } }, tag);
  }

  const leftIndex = state.leftBeads.findIndex((b) => b.id === id);
  const rightIndex = state.rightBeads.findIndex((b) => b.id === id);
  const index = leftIndex >= 0 ? leftIndex : rightIndex;
  if (index < 0) return {};

  if (state.mirrorMode) {
    const left = [...state.leftBeads];
    const right = [...state.rightBeads];
    if (left[index]) left[index] = { ...left[index], ...patch };
    if (right[index]) right[index] = { ...right[index], ...patch };
    return edit(state, { leftBeads: left, rightBeads: right }, tag);
  }

  const apply = (list: BeadConfig[]) => list.map((b) => (b.id === id ? { ...b, ...patch } : b));
  return edit(
    state,
    leftIndex >= 0 ? { leftBeads: apply(state.leftBeads) } : { rightBeads: apply(state.rightBeads) },
    tag
  );
};

const locate = (state: Strand, id: string | null) => {
  if (!id) return null;
  if (state.centerBead?.id === id) return { side: 'center' as const, index: 0 };
  const left = state.leftBeads.findIndex((b) => b.id === id);
  if (left >= 0) return { side: 'left' as const, index: left };
  const right = state.rightBeads.findIndex((b) => b.id === id);
  if (right >= 0) return { side: 'right' as const, index: right };
  return null;
};

export const useStore = create<AppState>((set, get) => ({
  activeBeadId: 'green-seed',
  // Starts disarmed so the first palette click is a visible change of state
  // rather than a silent no-op — that transition is what teaches the mode.
  armed: false,
  mirrorMode: true,
  selectedBeadId: null,
  hoverIntent: null,
  hoveredBeadId: null,
  beadSizes: {},
  beadWidths: {},
  ...DEFAULT_DESIGN,
  backdropId: BACKDROPS[0].id,
  past: [],
  future: [],
  historyTag: null,

  // Clicking the already-armed swatch disarms, which is how you get back to a
  // pure inspect mode. Picking a type also drops the instance selection so the
  // inspector falls back to that type's default size, ready to set before
  // anything is placed.
  pickBead: (beadId) =>
    set((state) =>
      state.activeBeadId === beadId
        ? { armed: !state.armed }
        : { activeBeadId: beadId, armed: true, selectedBeadId: null }
    ),
  disarm: () => set({ armed: false }),
  selectBead: (id) => set({ selectedBeadId: id }),

  // Pointer-move fires every frame the cursor is on a bead. Bailing on an
  // unchanged intent keeps the strand from re-rendering under the solver.
  setHoverIntent: (next) => set((state) => {
    const current = state.hoverIntent;
    if (current === next) return {};
    if (
      current && next &&
      current.instanceId === next.instanceId &&
      current.kind === next.kind &&
      current.side === next.side &&
      current.index === next.index
    ) return {};
    return { hoverIntent: next };
  }),

  setHoveredBeadId: (beadId) => set((state) =>
    state.hoveredBeadId === beadId ? {} : { hoveredBeadId: beadId }
  ),

  setTemplateSize: (beadId, size) => set((state) => ({
    beadSizes: { ...state.beadSizes, [beadId]: size },
  })),

  setTemplateWidth: (beadId, width) => set((state) => ({
    beadWidths: { ...state.beadWidths, [beadId]: width },
  })),

  setBeadSize: (id, size) => set((state) => applyToInstance(state, id, { size }, `size:${id}`)),
  setBeadWidth: (id, width) => set((state) => applyToInstance(state, id, { width }, `width:${id}`)),

  setWireThickness: (thickness) => set({ wireThickness: thickness }),
  setWireLength: (length) => set({ wireLength: length }),
  setWireType: (type) => set({ wireType: type }),
  setBackdrop: (id) => set({ backdropId: id }),
  toggleMirrorMode: () => set((state) => ({ mirrorMode: !state.mirrorMode })),

  // Placing or swapping a bead also selects it, so the inspector always shows
  // whatever the last click acted on without needing a separate mode.
  addBead: (side, beadId) => set((state) => {
    const left = newBead(state, beadId);
    const right = newBead(state, beadId);

    if (state.mirrorMode) {
      return edit(state, {
        leftBeads: [...state.leftBeads, left],
        rightBeads: [...state.rightBeads, right],
        selectedBeadId: side === 'left' ? left.id : right.id,
      });
    }

    return edit(state, side === 'left'
      ? { leftBeads: [...state.leftBeads, left], selectedBeadId: left.id }
      : { rightBeads: [...state.rightBeads, right], selectedBeadId: right.id });
  }),

  setCenterBead: (beadId) => set((state) => {
    if (!beadId) return edit(state, { centerBead: null, selectedBeadId: null });
    const bead = newBead(state, beadId);
    return edit(state, { centerBead: bead, selectedBeadId: bead.id });
  }),

  replaceBead: (side, index, beadId) => set((state) => {
    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      const left = newBead(state, beadId);
      const right = newBead(state, beadId);
      if (newLeft[index]) newLeft[index] = left;
      if (newRight[index]) newRight[index] = right;
      const focused = side === 'left' ? newLeft[index] : newRight[index];
      return edit(state, {
        leftBeads: newLeft,
        rightBeads: newRight,
        selectedBeadId: focused?.id ?? null,
      });
    }

    const bead = newBead(state, beadId);
    if (side === 'left') {
      const newLeft = [...state.leftBeads];
      newLeft[index] = bead;
      return edit(state, { leftBeads: newLeft, selectedBeadId: bead.id });
    }
    const newRight = [...state.rightBeads];
    newRight[index] = bead;
    return edit(state, { rightBeads: newRight, selectedBeadId: bead.id });
  }),

  insertBead: (side, index, beadId) => set((state) => {
    const bead = newBead(state, beadId);

    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      const other = newBead(state, beadId);
      newLeft.splice(index, 0, side === 'left' ? bead : other);
      newRight.splice(index, 0, side === 'left' ? other : bead);
      return edit(state, { leftBeads: newLeft, rightBeads: newRight, selectedBeadId: bead.id });
    }

    if (side === 'left') {
      const newLeft = [...state.leftBeads];
      newLeft.splice(index, 0, bead);
      return edit(state, { leftBeads: newLeft, selectedBeadId: bead.id });
    }
    const newRight = [...state.rightBeads];
    newRight.splice(index, 0, bead);
    return edit(state, { rightBeads: newRight, selectedBeadId: bead.id });
  }),

  removeBead: (side, index) => set((state) => {
    if (side === 'center') {
      return edit(state, { centerBead: null, selectedBeadId: null });
    }

    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      newLeft.splice(index, 1);
      newRight.splice(index, 1);
      return edit(state, { leftBeads: newLeft, rightBeads: newRight, selectedBeadId: null });
    }

    if (side === 'left') {
      const newLeft = [...state.leftBeads];
      newLeft.splice(index, 1);
      return edit(state, { leftBeads: newLeft, selectedBeadId: null });
    }
    const newRight = [...state.rightBeads];
    newRight.splice(index, 1);
    return edit(state, { rightBeads: newRight, selectedBeadId: null });
  }),

  removeSelected: () => {
    const state = get();
    const found = locate(state, state.selectedBeadId);
    if (found) state.removeBead(found.side, found.index);
  },

  moveBead: (side, from, to) => set((state) => {
    // `to` is a seam index in the pre-move list, so a bead dragged outward has
    // to account for the slot it vacated.
    const reorder = (list: BeadConfig[]) => {
      if (from < 0 || from >= list.length) return list;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(from < to ? to - 1 : to, 0, moved);
      return next;
    };

    if (from === to || from + 1 === to) return {};

    if (state.mirrorMode) {
      return edit(state, {
        leftBeads: reorder(state.leftBeads),
        rightBeads: reorder(state.rightBeads),
      });
    }
    return edit(state, side === 'left'
      ? { leftBeads: reorder(state.leftBeads) }
      : { rightBeads: reorder(state.rightBeads) });
  }),

  undo: () => set((state) => {
    const previous = state.past.at(-1);
    if (!previous) return {};
    return {
      ...previous,
      past: state.past.slice(0, -1),
      future: [strandOf(state), ...state.future].slice(0, HISTORY_LIMIT),
      selectedBeadId: null,
      hoverIntent: null,
      historyTag: null,
    };
  }),

  redo: () => set((state) => {
    const [next, ...rest] = state.future;
    if (!next) return {};
    return {
      ...next,
      past: [...state.past, strandOf(state)].slice(-HISTORY_LIMIT),
      future: rest,
      selectedBeadId: null,
      hoverIntent: null,
      historyTag: null,
    };
  }),

  // Not an edit, so it does not go on the undo stack — and it wipes the stack
  // outright. Undo after opening a different project would otherwise reach back
  // across the swap and pull the previous project's beads onto this wire.
  loadDesign: (design) => set({
    ...design,
    // Fresh instance ids so the loaded strand is simulated from scratch rather
    // than inheriting positions from whatever was on the wire before.
    leftBeads: design.leftBeads.map((b) => ({ ...b, id: generateId() })),
    rightBeads: design.rightBeads.map((b) => ({ ...b, id: generateId() })),
    centerBead: design.centerBead ? { ...design.centerBead, id: generateId() } : null,
    selectedBeadId: null,
    hoverIntent: null,
    past: [],
    future: [],
    historyTag: null,
  }),
}));
