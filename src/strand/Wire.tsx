import { useMemo } from 'react';
import * as THREE from 'three';
import { useStore } from '@/store/useStore';
import { Bead } from './Bead';
import { findBead } from '@/beads/registry';
import { getBeadGeometry, getBeadWidth } from '@/beads/geometry';
import { BEAD_GAP, wireSimulation, type SideLayout } from '@/strand/physics';
import { wasDrag } from '@/strand/picking';
import { INTENT_COLOR } from '@/strand/intentColors';

const UP = new THREE.Vector3(0, 1, 0);

export function Wire() {
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);
  const activeBeadId = useStore((s) => s.activeBeadId);
  const activeSize = useStore((s) => s.beadSizes[s.activeBeadId] ?? 1);
  const activeWidth = useStore((s) => s.beadWidths[s.activeBeadId] ?? 1);
  const armed = useStore((s) => s.armed);
  const mirrorMode = useStore((s) => s.mirrorMode);
  const hoverIntent = useStore((s) => s.hoverIntent);
  const addBead = useStore((s) => s.addBead);
  const selectBead = useStore((s) => s.selectBead);
  const wireThickness = useStore((s) => s.wireThickness);
  const wireLength = useStore((s) => s.wireLength);
  const wireType = useStore((s) => s.wireType);

  // Create a U-shaped curve for the necklace, scaled by wireLength
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4, 5, -2),
      new THREE.Vector3(-4, 1, 0),
      new THREE.Vector3(-2, -3 * wireLength, 1),
      new THREE.Vector3(0, -4 * wireLength, 1.5), // Center bottom
      new THREE.Vector3(2, -3 * wireLength, 1),
      new THREE.Vector3(4, 1, 0),
      new THREE.Vector3(4, 5, -2),
    ], false, 'chordal', 0.5);
  }, [wireLength]);

  const tubeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 100, wireThickness, 8, false);
  }, [curve, wireThickness]);

  // Generous invisible tube so the hair-thin wire is easy to hit. It is wider
  // than the smallest beads, so its handler defers whenever a bead is also
  // under the cursor rather than swallowing the click.
  const hitGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 100, 0.32, 12, false);
  }, [curve]);

  // Compute total length of the curve to map distances
  const curveLength = useMemo(() => curve.getLength(), [curve]);
  const centerDistance = curveLength / 2;

  // Beads are laid out from the centre outwards, each consuming its own width
  // along the wire, so a big stone and a tiny crimp both sit flush.
  const centerTemplate = centerBead ? findBead(centerBead.beadId) : null;
  const centerHalf = centerTemplate ? getBeadWidth(centerTemplate, centerBead?.size, centerBead?.width) / 2 : 0;

  /**
   * A previewed insert reserves its slot in the layout rather than being drawn
   * on top of it. The existing spring solver then does the work: the beads
   * outward of the gap slide apart and settle back when the preview clears, so
   * inserting is told from replacing by the strand physically opening — no
   * colour key required, and it reads the same in greyscale.
   */
  const gapTemplate = findBead(activeBeadId);
  const gapHalf = getBeadWidth(gapTemplate, activeSize, activeWidth) / 2;
  // An empty centre previews as one bead dead centre rather than a mirrored
  // pair straddling it, and reserves its room the same way a real pendant does.
  const previewPendant = armed && hoverIntent?.kind === 'pendant';
  const layoutCenterHalf = previewPendant ? gapHalf : centerHalf;
  const previewing = armed && hoverIntent?.kind === 'insert' && hoverIntent.side !== 'center';
  const gapSide = previewing ? (hoverIntent!.side as 'left' | 'right') : null;
  const gapAt = previewing ? hoverIntent!.index : null;

  // A mirrored insert lands on both arms, so both have to open.
  const gapIndexFor = (side: 'left' | 'right') =>
    gapSide !== null && (mirrorMode || gapSide === side) ? gapAt : null;

  const buildSide = (beads: typeof leftBeads, dir: -1 | 1, gapIndex: number | null, centreHalf: number) => {
    const inner = centerDistance + dir * centreHalf;
    const outer = dir === -1 ? 0 : curveLength;
    let cursor = inner;
    let gapRest: number | null = null;

    const openGap = () => {
      cursor += dir * (gapHalf + BEAD_GAP);
      gapRest = cursor;
      cursor += dir * gapHalf;
    };

    const slots = [];
    for (let i = 0; i < beads.length; i++) {
      if (gapIndex === i) openGap();
      const bead = beads[i];
      const half = getBeadWidth(findBead(bead.beadId), bead.size, bead.width) / 2;
      cursor += dir * (half + BEAD_GAP);
      const rest = cursor;
      cursor += dir * half;
      slots.push({
        id: bead.id,
        half,
        rest,
        // Only the outermost bead has a clear run in from the end of the wire.
        // Anything inserted mid-stack would have to pass through its neighbours
        // to get there, so it materialises in its slot instead.
        entry: i === beads.length - 1 ? outer - dir * half : rest,
      });
    }
    if (gapIndex !== null && gapIndex >= beads.length) openGap();

    return { layout: { slots, inner, dir, outer } as SideLayout, gapRest };
  };

  const sides = useMemo(
    () => ({
      left: buildSide(leftBeads, -1, gapIndexFor('left'), layoutCenterHalf),
      right: buildSide(rightBeads, 1, gapIndexFor('right'), layoutCenterHalf),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leftBeads, rightBeads, layoutCenterHalf, centerDistance, curveLength, gapSide, gapAt, gapHalf, mirrorMode]
  );

  /**
   * The same layout with nothing previewed. Beads hit-test against these slots
   * rather than against wherever the animation has carried them, so opening a
   * gap can never move the surface that asked for it — which is what made the
   * preview flicker on and off under a near-stationary cursor.
   */
  const restSides = useMemo(
    () => ({
      left: buildSide(leftBeads, -1, null, centerHalf),
      right: buildSide(rightBeads, 1, null, centerHalf),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leftBeads, rightBeads, centerHalf, centerDistance, curveLength]
  );

  wireSimulation.setLayouts([sides.left.layout, sides.right.layout]);

  const renderBeads = () => {
    const elements = [];

    if (centerBead) {
      elements.push(
        <Bead
          key={`center-${centerBead.id}`}
          position={curve.getPointAt(0.5)}
          beadId={centerBead.beadId}
          side="center"
          index={0}
          instanceId={centerBead.id}
          size={centerBead.size}
          width={centerBead.width}
          hitU={0.5}
          fixedU={0.5}
          curve={curve}
          curveLength={curveLength}
        />
      );
    }

    for (const side of ['left', 'right'] as const) {
      const beads = side === 'left' ? leftBeads : rightBeads;
      const { layout } = sides[side];
      beads.forEach((bead, i) => {
        const u = THREE.MathUtils.clamp(layout.slots[i].rest / curveLength, 0, 1);
        elements.push(
          <Bead
            key={`${side}-${bead.id}`}
            position={curve.getPointAt(u)}
            beadId={bead.beadId}
            side={side}
            index={i}
            instanceId={bead.id}
            size={bead.size}
            width={bead.width}
            hitU={restSides[side].layout.slots[i].rest / curveLength}
            curve={curve}
            curveLength={curveLength}
          />
        );
      });
    }

    return elements;
  };

  return (
    <group>
      {/* Invisible Wider Hitbox Mesh */}
      <mesh
        geometry={hitGeometry}
        onClick={(e) => {
          // A bead or the centre slot inside the tube owns the click; its own
          // handler runs instead.
          if (e.intersections.some((hit) => hit.object.userData.claimsClick)) return;
          e.stopPropagation();
          if (wasDrag(e.nativeEvent)) return;
          // Bare wire only accepts beads. Disarmed, it clears the selection,
          // which is the modeless equivalent of clicking empty canvas.
          if (!armed) {
            selectBead(null);
            return;
          }
          addBead(e.point.x < 0 ? 'left' : 'right', activeBeadId);
        }}
        onPointerOver={() => (document.body.style.cursor = armed ? 'copy' : 'default')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* The Visual Wire Mesh */}
      <mesh geometry={tubeGeometry}>
        {wireType === 'Fishing Line' && (
          <meshPhysicalMaterial color="#ffffff" metalness={0.1} roughness={0.0} transmission={0.9} thickness={0.05} transparent={true} opacity={1} />
        )}
        {wireType === 'Silver' && (
          <meshStandardMaterial color="#e8e8ea" metalness={1} roughness={0.16} envMapIntensity={1.8} />
        )}
        {wireType === 'Gold' && (
          <meshStandardMaterial color="#ffd98a" metalness={1} roughness={0.18} envMapIntensity={1.8} />
        )}
        {wireType === 'Black Cord' && (
          <meshStandardMaterial color="#15171c" metalness={0} roughness={0.85} />
        )}
      </mesh>

      {/* The pendant is placed from the strip's labelled slot, not from a ghost
          sphere floating on the canvas. The sphere had no armed state of its
          own, so it kept dropping a centrepiece while the palette was in
          Inspecting — and it sat exactly where the insert preview needs to be
          legible. */}

      {previewPendant && (
        <GhostBead
          curve={curve}
          u={0.5}
          geometry={getBeadGeometry(gapTemplate, activeSize, activeWidth)}
        />
      )}

      {(['left', 'right'] as const).map((side) => {
        const { gapRest } = sides[side];
        if (gapRest === null) return null;
        return (
          <GhostBead
            key={`ghost-${side}`}
            curve={curve}
            u={THREE.MathUtils.clamp(gapRest / curveLength, 0, 1)}
            geometry={getBeadGeometry(gapTemplate, activeSize, activeWidth)}
          />
        );
      })}

      {renderBeads()}
    </group>
  );
}

/** The bead that would land in the reserved gap, shown where it would sit. */
function GhostBead({ curve, u, geometry }: {
  curve: THREE.CatmullRomCurve3;
  u: number;
  geometry: THREE.BufferGeometry;
}) {
  const { position, quaternion } = useMemo(() => {
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    return {
      position: point,
      quaternion: new THREE.Quaternion().setFromUnitVectors(UP, tangent),
    };
  }, [curve, u]);

  return (
    <mesh geometry={geometry} position={position} quaternion={quaternion} raycast={() => null}>
      <meshBasicMaterial color={INTENT_COLOR.insert} transparent opacity={0.5} depthWrite={false} />
    </mesh>
  );
}
