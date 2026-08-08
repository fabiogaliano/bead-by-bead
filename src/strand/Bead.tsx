import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useStore, type HoverIntent } from '@/store/useStore';
import { findBead } from '@/beads/registry';
import { getBailGeometry, getBeadGeometry, getBeadWidth, getCharmDrop } from '@/beads/geometry';
import { getBailMaterial, getBeadMaterial } from '@/beads/materials';
import { wireSimulation } from '@/strand/physics';
import { CLAIMS_CLICK, beadIntent, wasDrag } from '@/strand/picking';
import { INTENT_COLOR } from '@/strand/intentColors';
import { getRemoveBadgeTexture } from '@/strand/badges';

interface BeadProps {
  position: THREE.Vector3;
  beadId: string;
  side: 'left' | 'right' | 'center';
  index: number;
  curve: THREE.CatmullRomCurve3;
  curveLength: number;
  /** Instance id, used for selection and by the wire simulation. */
  instanceId: string;
  /** Diameter across the wire; the drilled hole is unaffected. */
  size?: number;
  /** Extent along the wire, independent of diameter. */
  width?: number;
  /**
   * Curve parameter of this bead's slot in the layout with no preview gap open.
   * The hit volume is pinned here rather than to the bead's live position: a
   * previewed insert slides the beads outward, and if hovering moved the very
   * surface being hovered, the next pointer event would raycast against
   * different geometry and answer differently — so the strand flickered open
   * and shut without the cursor really moving at all.
   */
  hitU: number;
  /** Fixed curve parameter, used by the centre bead which does not slide. */
  fixedU?: number;
}

const UP = new THREE.Vector3(0, 1, 0);
// Reused across every bead's frame callback to keep the render loop allocation-free.
const scratchPos = new THREE.Vector3();
const scratchTangent = new THREE.Vector3();
const scratchLocal = new THREE.Vector3();
const scratchPerp = new THREE.Vector3();
const scratchView = new THREE.Vector3();

/**
 * How long the remove badge outlives the hover that revealed it. The badge is a
 * separate object from the bead, so the cursor is briefly over neither while it
 * travels between them; without a grace period the badge deletes itself out
 * from under the pointer on its way there.
 */
const BADGE_GRACE_MS = 280;

/** Shrink applied to a bead that is about to be swapped or removed. */
const YIELD_SCALE = 0.88;

/**
 * Floor on the hit volume's radius. A crimp is a couple of millimetres across
 * and was miserable to hit on its own terms; giving every bead the same minimum
 * girth also gives the remove badge somewhere to sit on the small ones without
 * landing on top of the bead it is attached to.
 */
const MIN_HIT_RADIUS = 0.2;

/**
 * No two beads out of the same mould sit on a strand alike. Every gold rondelle
 * shares one cached geometry and one cached material, so without this they are
 * identical copies in a row — which is among the loudest tells that a render is
 * synthetic, and among the cheapest to break.
 *
 * Both terms are deliberately tiny. The roll matters most: it stops facets,
 * veining and tooling marks from lining up down the strand, and costs nothing
 * because the hole axis is the axis of symmetry, so turning a bead about it
 * cannot change where it sits or how wide it is. The scale jitter is under the
 * 2% a real moulding run varies by, and is small enough that leaving the
 * layout's `getBeadWidth` ignorant of it is not worth the coupling.
 *
 * Seeded from the instance id so a bead keeps its own turn and heft across
 * re-renders rather than shuffling every frame.
 */
function instanceVariation(instanceId: string) {
  let h = 2166136261;
  for (let i = 0; i < instanceId.length; i++) {
    h ^= instanceId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return {
    spin: (((h >>> 0) % 4096) / 4096) * Math.PI * 2,
    scale: 0.985 + ((((h >>> 12) >>> 0) % 4096) / 4096) * 0.03,
  };
}

export function Bead({
  position, beadId, side, index, curve, curveLength, instanceId,
  size = 1, width = 1, hitU, fixedU,
}: BeadProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const bailRef = useRef<THREE.Mesh>(null);
  const hitRef = useRef<THREE.Group>(null);
  const badgeRef = useRef<THREE.Sprite>(null);

  // Per-field selectors: a strand can carry 25+ beads, and subscribing each one
  // to the whole store would re-render all of them on every slider tick. The
  // intent selector returns null for every bead but the hovered one, so only
  // that bead re-renders when the preview changes.
  const intent = useStore((s) => (s.hoverIntent?.instanceId === instanceId ? s.hoverIntent : null));
  const armed = useStore((s) => s.armed);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const selected = useStore((s) => s.selectedBeadId === instanceId);
  const hasPendant = useStore((s) => s.centerBead !== null);
  const setHoverIntent = useStore((s) => s.setHoverIntent);
  const replaceBead = useStore((s) => s.replaceBead);
  const insertBead = useStore((s) => s.insertBead);
  const removeBead = useStore((s) => s.removeBead);
  const setCenterBead = useStore((s) => s.setCenterBead);
  const selectBead = useStore((s) => s.selectBead);

  const clearTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (clearTimer.current !== null) clearTimeout(clearTimer.current);
  }, []);

  const template = findBead(beadId);
  const variation = useMemo(() => instanceVariation(instanceId), [instanceId]);
  const geometry = getBeadGeometry(template, size, width);
  const material = getBeadMaterial(template);
  const charmDrop = template.charm ? getCharmDrop(template, size) : 0;

  // A charm hangs off a bail instead of threading, and the centre bead has no
  // neighbours to sit between, so neither offers seams — a hit anywhere on them
  // means the bead itself.
  const seamable = side !== 'center' && !template.charm;
  const half = seamable ? getBeadWidth(template, size, width) / 2 : 0;
  const box = geometry.boundingBox!;
  const radius = box.max.x;
  const hitRadius = Math.max(radius * 1.06, MIN_HIT_RADIUS);
  // A charm is caught by a sphere around the whole drop, bail included.
  const charmHitRadius = (charmDrop + Math.max(box.max.x, box.max.y)) * 0.75;
  // Big enough to click on a seed bead, small enough not to dwarf one.
  const badgeScale = THREE.MathUtils.clamp((template.charm ? radius * 0.5 : radius * 0.75), 0.17, 0.28);

  // The hit volume stands still while the strand animates around it.
  const anchor = useMemo(() => {
    const u = THREE.MathUtils.clamp(hitU, 0, 1);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, curve.getTangentAt(u));
    return {
      position: curve.getPointAt(u),
      quaternion,
      // Cancels the slot's rotation, so the badge can be placed in world terms.
      upright: quaternion.clone().invert(),
      tangent: curve.getTangentAt(u).clone(),
    };
  }, [curve, hitU]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    let u = fixedU;
    if (u === undefined) {
      // Positions are solved for the whole wire at once so beads can collide;
      // whichever bead ticks first drives the step for this frame.
      wireSimulation.stepOnce(state.clock.elapsedTime, delta);
      const s = wireSimulation.positionOf(instanceId);
      if (s === undefined) return;
      u = s / curveLength;
    }

    u = THREE.MathUtils.clamp(u, 0, 1);
    curve.getPointAt(u, scratchPos);
    curve.getTangentAt(u, scratchTangent);

    groupRef.current.position.copy(scratchPos);

    if (template.charm) {
      // A charm hangs under gravity, so only its bail follows the wire.
      groupRef.current.quaternion.identity();
      bailRef.current?.quaternion.setFromUnitVectors(UP, scratchTangent);
    } else {
      // Threaded beads spin with the wire so the drilled hole stays on it.
      groupRef.current.quaternion.setFromUnitVectors(UP, scratchTangent);
    }

    // Eased rather than snapped, so a cursor skimming along the strand reads as
    // beads yielding in turn instead of a row of hard toggles.
    if (bodyRef.current) {
      const yields = intent?.kind === 'replace' || intent?.kind === 'remove';
      const target = (yields ? YIELD_SCALE : 1) * variation.scale;
      const next = THREE.MathUtils.damp(bodyRef.current.scale.x, target, 14, delta);
      bodyRef.current.scale.setScalar(next);
    }

    /*
     * The badge rides the bead's rim on the screen-perpendicular side, which is
     * the one direction whose extent is always the bead's radius. A fixed
     * diagonal offset flew off the thin beads entirely — a rondelle is barely
     * anything along the wire, so half the offset pointed into empty space and
     * the cursor lost the bead before it arrived.
     *
     * Pulling it toward the camera keeps it the nearest intersection, ahead of
     * the hit cylinder it sits inside, so the sprite's own handlers win.
     */
    if (badgeRef.current) {
      state.camera.getWorldDirection(scratchView);

      if (template.charm) {
        // A charm hangs instead of threading, so it has no thin axis and no
        // tangent to sit beside — a perpendicular offset lands in the middle of
        // it. Its silhouette is roughly as tall as it is wide, so the corner of
        // its hit sphere is the one spot that clears the shape.
        const reach = charmHitRadius;
        scratchPerp.set(0.66, 0.66, 0).multiplyScalar(reach);
      } else {
        scratchPerp.crossVectors(anchor.tangent, scratchView);
        if (scratchPerp.lengthSq() < 1e-6) scratchPerp.set(0, 1, 0);
        else scratchPerp.normalize();
        if (scratchPerp.y < 0) scratchPerp.negate();
        // Measured against the hit volume, not the bead. On a large bead that
        // lands on the rim; on a tiny one it sits clear of it, so the badge
        // never covers the target it belongs to — and either way it stays
        // inside the volume, with no dead space to cross on the way.
        scratchPerp.multiplyScalar(hitRadius * 0.8);
      }

      const depth = template.charm ? charmHitRadius : hitRadius;
      badgeRef.current.position
        .copy(scratchPerp)
        .addScaledVector(scratchView, -(depth * 1.4 + 0.15));
      badgeRef.current.position.y -= charmDrop;
    }
  });

  const holdIntent = (kind: HoverIntent['kind'], at: number) => {
    if (clearTimer.current !== null) {
      clearTimeout(clearTimer.current);
      clearTimer.current = null;
    }
    setHoverIntent({ instanceId, kind, side, index: at });
  };

  const readIntent = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const localY = hitRef.current
      ? hitRef.current.worldToLocal(scratchLocal.copy(e.point)).y
      : 0;
    return beadIntent(
      side === 'right' ? 'right' : 'left',
      index,
      localY,
      half,
      { altKey: e.nativeEvent.altKey, shiftKey: e.nativeEvent.shiftKey },
      intent?.kind === 'insert' || intent?.kind === 'pendant'
    );
  };

  const isPendantSlot = (next: ReturnType<typeof readIntent>) =>
    next.kind === 'insert' && next.index === 0 && !hasPendant;

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const next = readIntent(e);
    if (isPendantSlot(next)) return holdIntent('pendant', 0);
    holdIntent(next.kind, next.kind === 'insert' ? next.index : index);
  };

  const handleOut = () => {
    if (clearTimer.current !== null) clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      clearTimer.current = null;
      // Another bead may have taken the preview in the meantime; only the bead
      // that still owns it is allowed to clear it.
      if (useStore.getState().hoverIntent?.instanceId === instanceId) setHoverIntent(null);
      document.body.style.cursor = 'auto';
    }, BADGE_GRACE_MS);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (wasDrag(e.nativeEvent)) return;

    const next = readIntent(e);

    if (next.kind === 'remove') {
      removeBead(side, index);
      return;
    }

    // Disarmed, the strand is in inspection posture: a click only focuses the
    // bead for the inspector, and clicking the focused one lets it go.
    if (!armed) {
      selectBead(selected ? null : instanceId);
      return;
    }

    if (next.kind === 'insert') {
      if (isPendantSlot(next)) setCenterBead(activeBeadId);
      else insertBead(side === 'right' ? 'right' : 'left', next.index, activeBeadId);
      return;
    }

    if (side === 'center') setCenterBead(activeBeadId);
    else replaceBead(side, index, activeBeadId);
  };

  // Insert needs no rim: the strand opening a gap around the ghost bead is a
  // louder and more literal signal than any outline could be.
  const rim =
    intent?.kind === 'remove' ? INTENT_COLOR.remove
    : armed && intent?.kind === 'replace' ? INTENT_COLOR.replace
    : selected ? INTENT_COLOR.select
    : null;


  return (
    <>
      {/* Presentation. Raycasting is off throughout, so where a bead has
          animated to can never decide what the cursor is pointing at. */}
      <group ref={groupRef} position={position}>
        {template.charm && (
          <mesh ref={bailRef} geometry={getBailGeometry()} material={getBailMaterial()} raycast={() => null} />
        )}

        {/* A charm hangs facing forward and is not symmetric about its bail, so
            only threaded beads may roll. */}
        <group ref={bodyRef} rotation={template.charm ? undefined : [0, variation.spin, 0]}>
          <mesh
            geometry={geometry}
            material={material}
            position={template.charm ? [0, -charmDrop, 0] : undefined}
            raycast={() => null}
          />

          {rim && (
            // Back-faced shell reads as a rim around the silhouette, which works on
            // the bored shapes where a wireframe or tint would just look muddy.
            <mesh
              geometry={geometry}
              scale={1.09}
              position={template.charm ? [0, -charmDrop, 0] : undefined}
              raycast={() => null}
            >
              <meshBasicMaterial color={rim} side={THREE.BackSide} transparent opacity={0.85} depthWrite={false} />
            </mesh>
          )}
        </group>
      </group>

      {/* Interaction. Pinned to the ungapped slot, so opening a gap moves the
          beads without ever moving the target under the cursor. */}
      <group
        ref={hitRef}
        position={anchor.position}
        quaternion={template.charm ? undefined : anchor.quaternion}
        onClick={handleClick}
        onPointerMove={handleMove}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={handleOut}
      >
        <mesh position={template.charm ? [0, -charmDrop, 0] : undefined} userData={CLAIMS_CLICK}>
          {template.charm ? (
            <sphereGeometry args={[charmHitRadius, 12, 12]} />
          ) : (
            <cylinderGeometry args={[hitRadius, hitRadius, Math.max(half * 2, 0.06), 14, 1]} />
          )}
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Rides the static anchor with the rest of the hit surface. On the
            moving mesh it slid out from under the cursor mid-reach; and it only
            appears for a replace, since remove acts on a bead while insert acts
            on a gap — offering both at once while the strand parts asked the
            cursor to chase a target through moving geometry. */}
        <group quaternion={template.charm ? undefined : anchor.upright}>
          {(intent?.kind === 'replace' || intent?.kind === 'remove') && (
            <sprite
              ref={badgeRef}
              scale={[badgeScale, badgeScale, badgeScale]}
              userData={CLAIMS_CLICK}
              onClick={(e) => {
                e.stopPropagation();
                if (!wasDrag(e.nativeEvent)) removeBead(side, index);
              }}
              onPointerMove={(e) => {
                e.stopPropagation();
                holdIntent('remove', index);
              }}
            >
              <spriteMaterial map={getRemoveBadgeTexture()} transparent depthTest={false} />
            </sprite>
          )}
        </group>
      </group>
    </>
  );
}
