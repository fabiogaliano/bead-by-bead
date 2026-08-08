/**
 * Beads slide along one axis — arc length from the start of the wire — so the
 * whole simulation is 1D. Each bead springs toward its slot in the packed
 * layout, then a relaxation pass stops neighbours from interpenetrating.
 *
 * The per-bead springs used to run independently inside each <Bead>, which is
 * why a bead sliding in would pass straight through the ones already on the
 * wire: nothing in the integration knew the others existed.
 */

const TENSION = 150;
const FRICTION = 15;
/** Explicit Euler diverges past ~2/sqrt(TENSION). */
const MAX_STEP = 1 / 60;
/** Cap on how much stalled time one frame replays, for backgrounded tabs. */
const MAX_CATCH_UP = 0.25;
/** Hairline gap so touching beads don't z-fight. */
export const BEAD_GAP = 0.004;

export interface BeadSlot {
  /** Bead instance id. */
  id: string;
  /** Half the bead's extent along the wire. */
  half: number;
  /** Arc-length position this bead settles at. */
  rest: number;
  /** Where the bead starts the first time it is seen. */
  entry: number;
}

export interface SideLayout {
  slots: BeadSlot[];
  /** Arc length the innermost bead may not cross, set by the centre bead. */
  inner: number;
  /** Direction of travel from the centre: -1 for the left arm, +1 for the right. */
  dir: -1 | 1;
  /** Far end of the wire, in arc length. */
  outer: number;
}

interface Body {
  s: number;
  v: number;
}

export class WireSimulation {
  private bodies = new Map<string, Body>();
  private layouts: SideLayout[] = [];
  private lastFrame = -1;

  /** Called during render whenever the arrangement or wire changes. */
  setLayouts(layouts: SideLayout[]) {
    this.layouts = layouts;

    const live = new Set<string>();
    for (const layout of layouts) {
      for (const slot of layout.slots) {
        live.add(slot.id);
        if (!this.bodies.has(slot.id)) {
          this.bodies.set(slot.id, { s: slot.entry, v: 0 });
        }
      }
    }
    for (const id of this.bodies.keys()) {
      if (!live.has(id)) this.bodies.delete(id);
    }
  }

  /**
   * Every bead calls this from its own frame callback; only the first call in a
   * given frame integrates, so the solver runs exactly once per frame without
   * needing a render priority (which would take over r3f's render loop).
   */
  stepOnce(frame: number, delta: number) {
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;

    let remaining = Math.min(delta, MAX_CATCH_UP);
    while (remaining > 0) {
      const step = Math.min(remaining, MAX_STEP);
      remaining -= step;
      this.integrate(step);
    }
  }

  private integrate(dt: number) {
    for (const layout of this.layouts) {
      const { slots, dir } = layout;

      for (const slot of slots) {
        const body = this.bodies.get(slot.id)!;
        const displacement = slot.rest - body.s;
        const acceleration = displacement * TENSION - body.v * FRICTION;
        body.v += acceleration * dt;
        body.s += body.v * dt;
      }

      // Resolve contacts from the centre outwards. The bead nearer the centre
      // is always the obstacle: it is either at rest against the centre bead or
      // already blocked by its own inner neighbour, so a single ordered pass
      // settles the chain.
      let limit = layout.inner;
      for (const slot of slots) {
        const body = this.bodies.get(slot.id)!;
        const nearest = limit + dir * (slot.half + BEAD_GAP);
        // dir === -1 means arc length decreases outward, so the bead must stay
        // at or below `nearest`; dir === +1 flips the comparison.
        const penetrating = dir === -1 ? body.s > nearest : body.s < nearest;
        if (penetrating) {
          body.s = nearest;
          // Inelastic contact: kill only the velocity driving the overlap.
          if (dir === -1 ? body.v > 0 : body.v < 0) body.v = 0;
        }
        limit = body.s + dir * slot.half;
      }

      // Keep beads on the wire.
      for (const slot of slots) {
        const body = this.bodies.get(slot.id)!;
        const end = layout.outer;
        if (dir === -1 ? body.s < end + slot.half : body.s > end - slot.half) {
          body.s = dir === -1 ? end + slot.half : end - slot.half;
          body.v = 0;
        }
      }
    }
  }

  /** Arc-length position of a bead, or undefined if it isn't simulated. */
  positionOf(id: string): number | undefined {
    return this.bodies.get(id)?.s;
  }
}

export const wireSimulation = new WireSimulation();
