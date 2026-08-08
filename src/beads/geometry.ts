import * as THREE from 'three';
import type { BeadGeometrySpec, BeadTemplate } from '@/beads/library';

/**
 * Every bead is built as a lathe around the Y axis, so "hole axis = local Y"
 * holds for the whole library. Bead.tsx can then align any bead to the wire
 * with a single up -> tangent rotation.
 */

const v2 = (x: number, y: number) => new THREE.Vector2(x, y);

function arc(cx: number, cy: number, r: number, from: number, to: number, steps: number) {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + (to - from) * (i / steps);
    out.push(v2(cx + r * Math.cos(a), cy + r * Math.sin(a)));
  }
  return out;
}

/**
 * The profile is walked bore-top -> bore-bottom -> outer surface -> back to
 * bore-top. LatheGeometry derives normals from the walk direction, so this
 * order is what makes the bore face inward and the shell face outward.
 * The last point coincides with the first, which closes the shell.
 */
function drilledProfile(
  radius: number,
  height: number,
  hole: number,
  chamfer: number,
  steps: number,
  outerRadius: (t: number) => number
) {
  // The pole is cut where the outer surface reaches the rim of the rolled edge.
  // Clamped against the remaining wall so a bead scaled down towards its fixed
  // bore still produces a valid profile.
  const rolled = Math.min(chamfer, (radius - hole) * 0.45);
  const cut = Math.min(0.999, (hole + rolled) / radius);
  const psiMax = Math.acos(cut);
  const yTop = height * Math.sin(psiMax);
  const c = Math.min(rolled, yTop * 0.8);
  const bore = yTop - c;

  const pts: THREE.Vector2[] = [v2(hole, bore), v2(hole, -bore)];
  pts.push(...arc(hole + c, -bore, c, Math.PI, Math.PI * 1.5, 4).slice(1));
  for (let i = 1; i <= steps; i++) {
    const psi = -psiMax + (2 * psiMax * i) / steps;
    const t = (Math.sin(psi) / Math.sin(psiMax) + 1) / 2; // 0 at bottom pole, 1 at top
    pts.push(v2(outerRadius(t) * Math.cos(psi), height * Math.sin(psi)));
  }
  pts.push(...arc(hole + c, bore, c, Math.PI / 2, Math.PI, 4).slice(1));
  return pts;
}

/** Oblate (rondelle) or spherical bead with a drilled bore. */
function rondelle(spec: Extract<BeadGeometrySpec, { kind: 'rondelle' }>) {
  const { radius, height, hole } = spec;
  const pts = drilledProfile(
    radius,
    height,
    hole,
    spec.chamfer ?? radius * 0.12,
    spec.profileSteps ?? 20,
    () => radius
  );
  return new THREE.LatheGeometry(pts, spec.segments ?? 48);
}

/** Two stacked lobes with a waist — the ribbed gold beads in the reference. */
function grooved(spec: Extract<BeadGeometrySpec, { kind: 'grooved' }>) {
  const { radius, height, hole, lobes, groove } = spec;
  const pts = drilledProfile(
    radius,
    height,
    hole,
    spec.chamfer ?? radius * 0.15,
    (spec.profileSteps ?? 12) * lobes,
    (t) => radius * (1 - groove + groove * Math.pow(Math.abs(Math.sin(Math.PI * lobes * t)), 0.55))
  );
  return new THREE.LatheGeometry(pts, spec.segments ?? 48);
}

/**
 * Straight-walled tube with rolled edges top and bottom — crimp tubes and
 * cylinder spacers. The chamfers matter more than the silhouette: a highlight
 * rolling over a bevel is most of what reads as polished metal.
 */
function barrel(spec: Extract<BeadGeometrySpec, { kind: 'barrel' }>) {
  const { radius, height, hole } = spec;
  const c = Math.min(spec.chamfer ?? radius * 0.22, height * 0.45, (radius - hole) * 0.4);
  const bore = height - c;
  const pts: THREE.Vector2[] = [v2(hole, bore), v2(hole, -bore)];
  pts.push(...arc(hole + c, -bore, c, Math.PI, Math.PI * 1.5, 4).slice(1));
  pts.push(v2(radius - c, -height));
  pts.push(...arc(radius - c, -bore, c, Math.PI * 1.5, Math.PI * 2, 4).slice(1));
  pts.push(v2(radius, bore));
  pts.push(...arc(radius - c, bore, c, 0, Math.PI / 2, 4).slice(1));
  pts.push(v2(hole + c, height));
  pts.push(...arc(hole + c, bore, c, Math.PI / 2, Math.PI, 4).slice(1));
  return new THREE.LatheGeometry(pts, spec.segments ?? 48);
}

/** Jump ring. Lathed rather than TorusGeometry to keep the hole on Y. */
function ring(spec: Extract<BeadGeometrySpec, { kind: 'ring' }>) {
  const steps = spec.tubeSegments ?? 20;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI + (2 * Math.PI * i) / steps;
    pts.push(v2(spec.radius + spec.tube * Math.cos(a), spec.tube * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, spec.segments ?? 48);
}

/** Puffed heart charm: heavy bevel on a shallow extrusion. */
function heart(spec: Extract<BeadGeometrySpec, { kind: 'heart' }>) {
  const shape = new THREE.Shape();
  const n = 72;
  const s = spec.size / 17;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    if (i === 0) shape.moveTo(x * s, y * s);
    else shape.lineTo(x * s, y * s);
  }
  const bevel = spec.depth * 0.42;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(spec.depth - bevel * 2, 0.001),
    bevelEnabled: true,
    bevelSegments: 8,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

/** Smallest wall left between the outer surface and the bore when shrinking. */
const MIN_WALL = 0.022;

/**
 * Resizes a bead without touching its bore. Beads of very different diameters
 * are drilled to the same size in reality — that is what lets them share a
 * wire — so `hole` is held constant and only the body scales. For a jump ring
 * the aperture plays the role of the bore, so the wire thickens around a fixed
 * inner diameter instead.
 */
function scaleSpec(spec: BeadGeometrySpec, size: number): BeadGeometrySpec {
  if (size === 1) return spec;

  switch (spec.kind) {
    case 'rondelle':
      return {
        ...spec,
        radius: Math.max(spec.radius * size, spec.hole + MIN_WALL),
        height: Math.max(spec.height * size, MIN_WALL),
        chamfer: (spec.chamfer ?? spec.radius * 0.12) * size,
      };
    case 'grooved':
      return {
        ...spec,
        radius: Math.max(spec.radius * size, spec.hole + MIN_WALL),
        height: Math.max(spec.height * size, MIN_WALL),
        chamfer: (spec.chamfer ?? spec.radius * 0.15) * size,
      };
    case 'barrel':
      return {
        ...spec,
        radius: Math.max(spec.radius * size, spec.hole + MIN_WALL),
        height: Math.max(spec.height * size, MIN_WALL),
        chamfer: (spec.chamfer ?? spec.radius * 0.22) * size,
      };
    case 'ring': {
      const aperture = spec.radius - spec.tube;
      const tube = spec.tube * size;
      return { ...spec, tube, radius: aperture + tube };
    }
    case 'heart':
      // A charm hangs from its bail rather than threading, so it scales freely.
      return { ...spec, size: spec.size * size, depth: spec.depth * size };
  }
}

/** Quantised so the geometry cache stays bounded as a slider is dragged. */
const SIZE_STEP = 0.05;
const quantize = (size: number) =>
  Math.round(Math.round(size / SIZE_STEP) * SIZE_STEP * 100) / 100;

function build(spec: BeadGeometrySpec): THREE.BufferGeometry {
  switch (spec.kind) {
    case 'rondelle':
      return rondelle(spec);
    case 'grooved':
      return grooved(spec);
    case 'barrel':
      return barrel(spec);
    case 'ring':
      return ring(spec);
    case 'heart':
      return heart(spec);
  }
}

const geometryCache = new Map<string, THREE.BufferGeometry>();

/**
 * `size` is the bead's diameter across the wire; `width` is how much of the
 * wire it eats. They are separate because they are separate in the bead tray —
 * a 6mm rondelle and a 6mm round have the same face and very different
 * footprints — and scaling both together made it impossible to reach either.
 *
 * Width is applied to the finished lathe along Y, the hole axis, so it
 * stretches the bore and the rolled edges with the body and leaves the drilled
 * diameter alone. A charm hangs from a bail rather than threading, so its
 * footprint is the bail and width does not apply.
 */
export function getBeadGeometry(template: BeadTemplate, size = 1, width = 1): THREE.BufferGeometry {
  const scale = quantize(size);
  const stretch = template.charm ? 1 : quantize(width);
  const key =
    scale === 1 && stretch === 1 ? template.id : `${template.id}@${scale}x${stretch}`;

  let geo = geometryCache.get(key);
  if (!geo) {
    geo = build(scaleSpec(template.geometry, scale));
    // applyMatrix4 carries the normal matrix, so a non-uniform scale here does
    // not flatten the shading the way a mesh-level scale would.
    if (stretch !== 1) geo.scale(1, stretch, 1);
    geo.computeBoundingBox();
    geometryCache.set(key, geo);
  }
  return geo;
}

/** Loop that the wire threads through on a hanging charm. */
export const BAIL = { radius: 0.07, tube: 0.02 };

let bailGeometry: THREE.BufferGeometry | null = null;
export function getBailGeometry() {
  if (!bailGeometry) {
    bailGeometry = ring({ kind: 'ring', radius: BAIL.radius, tube: BAIL.tube, segments: 32, tubeSegments: 14 });
  }
  return bailGeometry;
}

/** Extent along the wire, used to space neighbours so they touch but don't intersect. */
export function getBeadWidth(template: BeadTemplate, size = 1, width = 1): number {
  // A charm occupies only its bail on the wire, and the bail never resizes.
  if (template.charm) return (BAIL.radius + BAIL.tube) * 2;
  const box = getBeadGeometry(template, size, width).boundingBox!;
  return box.max.y - box.min.y;
}

/** How far a charm hangs below the wire. */
export function getCharmDrop(template: BeadTemplate, size = 1): number {
  const box = getBeadGeometry(template, size).boundingBox!;
  return BAIL.radius + BAIL.tube * 0.5 + box.max.y;
}
