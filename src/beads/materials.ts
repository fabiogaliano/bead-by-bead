import * as THREE from 'three';
import type { BeadTemplate } from '@/beads/library';
import { getMetalRoughnessMap, getStoneTextures } from './textures';

/**
 * Materials are cached per template: with dozens of beads on the wire, sharing
 * instances keeps us to one shader program and one texture upload per type.
 */

const cache = new Map<string, THREE.MeshPhysicalMaterial>();

/**
 * Polished gold. The base colour is the sRGB encoding of gold's measured
 * reflectance, warmed slightly towards the plated findings in the reference.
 */
const GOLD = '#ffd98a';

function buildGold(t: BeadTemplate) {
  return new THREE.MeshPhysicalMaterial({
    color: t.color ?? GOLD,
    metalness: 1,
    // The map carries the real value; the factor scales its upper bound.
    roughness: t.metal?.roughness ?? 0.13,
    roughnessMap: getMetalRoughnessMap(),
    envMapIntensity: 1.9,
  });
}

function buildGlass(t: BeadTemplate) {
  const g = t.glass!;
  return new THREE.MeshPhysicalMaterial({
    color: t.color,
    metalness: 0,
    roughness: g.roughness,
    transmission: g.transmission,
    thickness: g.thickness,
    ior: 1.52,
    attenuationColor: new THREE.Color(g.attenuationColor ?? t.color),
    attenuationDistance: g.attenuationDistance ?? 0.5,
    // Glass beads read as glass mostly through the hard specular skin.
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
  });
}

function buildStone(t: BeadTemplate) {
  const s = t.stone!;
  const { map, roughnessMap, bumpMap } = getStoneTextures(t.id, s);
  return new THREE.MeshPhysicalMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: t.faceted ? 0.4 : 1.2,
    // Roughness lives entirely in the map's baked range.
    roughness: 1,
    metalness: 0,
    clearcoat: s.clearcoat ?? 0.5,
    clearcoatRoughness: 0.12,
    sheen: s.sheenColor ? 1 : 0,
    sheenColor: new THREE.Color(s.sheenColor ?? '#ffffff'),
    sheenRoughness: 0.35,
    transmission: s.translucency ?? 0,
    thickness: s.translucency ? 0.6 : 0,
    ior: 1.55,
    flatShading: !!t.faceted,
    envMapIntensity: 1.1,
  });
}

export function getBeadMaterial(t: BeadTemplate): THREE.MeshPhysicalMaterial {
  let material = cache.get(t.id);
  if (!material) {
    material = t.finish === 'gold' ? buildGold(t) : t.finish === 'glass' ? buildGlass(t) : buildStone(t);
    cache.set(t.id, material);
  }
  return material;
}

let bailMaterial: THREE.MeshPhysicalMaterial | null = null;

export function getBailMaterial(): THREE.MeshPhysicalMaterial {
  if (!bailMaterial) {
    bailMaterial = new THREE.MeshPhysicalMaterial({
      color: GOLD,
      metalness: 1,
      roughness: 0.12,
      roughnessMap: getMetalRoughnessMap(),
      envMapIntensity: 1.9,
    });
  }
  return bailMaterial;
}
