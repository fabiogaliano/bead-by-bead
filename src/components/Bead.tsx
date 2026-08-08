import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../store/useStore';

interface BeadProps {
  position: THREE.Vector3;
  color: string;
  side: 'left' | 'right' | 'center';
  index: number;
  startU?: number;
  targetU?: number;
  curve?: THREE.CatmullRomCurve3;
}

export function Bead({ position, color, side, index, startU, targetU, curve }: BeadProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { replaceBead, insertBead, removeBead, activeColor, clickMode } = useStore();
  
  // Physics state for sliding
  const uRef = useRef(startU ?? targetU ?? 0.5);
  const velocityRef = useRef(0);
  
  useEffect(() => {
    if (startU !== undefined) {
      uRef.current = startU; // Reset to start when newly mounted
    }
  }, [startU]);

  useFrame((state, delta) => {
    if (!curve || targetU === undefined || !meshRef.current) return;
    
    // Simple spring physics for sliding down the wire
    const tension = 150;
    const friction = 15;
    
    const displacement = targetU - uRef.current;
    const springForce = displacement * tension;
    const dampingForce = -velocityRef.current * friction;
    const acceleration = springForce + dampingForce;
    
    velocityRef.current += acceleration * delta;
    uRef.current += velocityRef.current * delta;
    
    // Get position along curve
    const newPos = curve.getPointAt(Math.max(0, Math.min(1, uRef.current)));
    meshRef.current.position.copy(newPos);
  });

  const handleClick = (e: any) => {
    e.stopPropagation();
    
    if (clickMode === 'remove') {
      removeBead(side, index);
      return;
    }
    
    if (side !== 'center') {
      if (clickMode === 'insert') {
        // When inserting, we add at this index, pushing this bead and all above it UP
        insertBead(side, index, activeColor);
      } else {
        replaceBead(side, index, activeColor);
      }
    } else {
      // center bead handling... for now ignore insert on center
    }
  };

  return (
    <mesh 
      ref={meshRef}
      position={position} 
      onClick={handleClick}
      onPointerOver={() => document.body.style.cursor = 'pointer'}
      onPointerOut={() => document.body.style.cursor = 'auto'}
      castShadow
      receiveShadow
    >
      <sphereGeometry args={[0.3, 32, 32]} />
      <meshPhysicalMaterial 
        color={color} 
        metalness={0.1} 
        roughness={0.2}
        clearcoat={1.0}
        clearcoatRoughness={0.1}
      />
    </mesh>
  );
}
