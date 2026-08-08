import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { Bead } from './Bead';

const BEAD_RADIUS = 0.3;

export function Wire() {
  const { leftBeads, rightBeads, centerBead, activeColor, addBead, setCenterBead } = useStore();

  // Create a U-shaped curve for the necklace
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4, 5, -2),
      new THREE.Vector3(-4, 1, 0),
      new THREE.Vector3(-2, -3, 1),
      new THREE.Vector3(0, -4, 1.5), // Center bottom
      new THREE.Vector3(2, -3, 1),
      new THREE.Vector3(4, 1, 0),
      new THREE.Vector3(4, 5, -2),
    ], false, 'chordal', 0.5);
  }, []);

  const tubeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 100, 0.05, 8, false);
  }, [curve]);

  // Compute total length of the curve to map distances
  const curveLength = useMemo(() => curve.getLength(), [curve]);
  const centerDistance = curveLength / 2;

  // We place beads starting from the center and moving outwards
  // Center bead is exactly at centerDistance
  // Left beads go from centerDistance - BEAD_RADIUS*2 outwards
  // Right beads go from centerDistance + BEAD_RADIUS*2 outwards

  const renderBeads = () => {
    const elements = [];
    
    // Render Center Bead
    if (centerBead) {
      const position = curve.getPointAt(0.5);
      elements.push(
        <Bead key={`center-${centerBead.id}`} position={position} color={centerBead.color} side="center" index={0} />
      );
    }

    // Render Left Beads
    leftBeads.forEach((bead, i) => {
      // Offset from center. i=0 is closest to center
      const distance = centerDistance - (BEAD_RADIUS * 2.0) * (i + (centerBead ? 1 : 0.5));
      const u = distance / curveLength;
      // Ensure we don't go off the curve
      if (u >= 0 && u <= 1) {
        const position = curve.getPointAt(u);
        elements.push(
          <Bead key={`left-${bead.id}`} position={position} color={bead.color} side="left" index={i} startU={0} targetU={u} curve={curve} />
        );
      }
    });

    // Render Right Beads
    rightBeads.forEach((bead, i) => {
      const distance = centerDistance + (BEAD_RADIUS * 2.0) * (i + (centerBead ? 1 : 0.5));
      const u = distance / curveLength;
      if (u >= 0 && u <= 1) {
        const position = curve.getPointAt(u);
        elements.push(
          <Bead key={`right-${bead.id}`} position={position} color={bead.color} side="right" index={i} startU={1} targetU={u} curve={curve} />
        );
      }
    });

    return elements;
  };

  return (
    <group>
      {/* The Wire Mesh */}
      <mesh geometry={tubeGeometry}>
        <meshStandardMaterial color="#888888" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Hit areas for dropping beads on the wire */}
      {/* Top Left Drop Zone */}
      <mesh 
        position={[-4, 5, -2]} 
        onClick={(e) => { e.stopPropagation(); addBead('left', activeColor); }}
        onPointerOver={() => document.body.style.cursor = 'pointer'}
        onPointerOut={() => document.body.style.cursor = 'auto'}
      >
        <sphereGeometry args={[0.6, 16, 16]} />
        <meshBasicMaterial color={activeColor} transparent opacity={0.3} depthWrite={false} />
      </mesh>

      {/* Top Right Drop Zone */}
      <mesh 
        position={[4, 5, -2]} 
        onClick={(e) => { e.stopPropagation(); addBead('right', activeColor); }}
        onPointerOver={() => document.body.style.cursor = 'pointer'}
        onPointerOut={() => document.body.style.cursor = 'auto'}
      >
        <sphereGeometry args={[0.6, 16, 16]} />
        <meshBasicMaterial color={activeColor} transparent opacity={0.3} depthWrite={false} />
      </mesh>

      {/* Center Drop Zone (only active if no center bead) */}
      {!centerBead && (
        <mesh 
          position={[0, -4, 1.5]} 
          onClick={(e) => { e.stopPropagation(); setCenterBead(activeColor); }}
          onPointerOver={() => document.body.style.cursor = 'pointer'}
          onPointerOut={() => document.body.style.cursor = 'auto'}
        >
          <sphereGeometry args={[0.6, 16, 16]} />
          <meshBasicMaterial color={activeColor} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      )}

      {renderBeads()}
    </group>
  );
}
