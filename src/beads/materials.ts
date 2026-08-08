import * as THREE from 'three';
import type { BeadFinish, BeadTemplate } from '@/beads/library';
import { getMetalRoughnessMap, getStoneTextures } from './textures';

/**
 * Materials are cached per template: with dozens of beads on the wire, sharing
 * instances keeps us to one shader program and one texture upload per type.
 *
 * One family per builder, named for the substrate rather than the imitation —
 * see docs/tmp/bead-finish-taxonomy.md.
 */

const cache = new Map<string, THREE.MeshPhysicalMaterial>();

/**
 * Polished gold. The base colour is the sRGB encoding of gold's measured
 * reflectance, warmed slightly towards the plated findings in the reference.
 */
const GOLD = '#ffd98a';

/** PMMA, not glass at 1.52. Small, but it is the Fresnel rim, and at bead scale the rim is most of what you see. */
const ACRYLIC_IOR = 1.49;

/**
 * Diffuse transmission, approximated by lighting the surface a second time from
 * the hemisphere behind it.
 *
 * Opaque acrylic bleeds light at thin walls and around the bore, and that bleed
 * is most of what separates a plastic bead from a ceramic one. `transmission`
 * would buy it with a full extra scene render pass — for refraction that is
 * invisible on a 2mm bead. Sampling the environment along -N costs one probe
 * fetch and gets the read.
 *
 * Keep the amounts low. Light arriving from behind is light that does not vary
 * with the surface facing the viewer, so this trades form for glow one-for-one
 * — past roughly 0.2 a pale bead stops being a sphere and becomes a flat disc.
 */
function withTranslucency(material: THREE.MeshPhysicalMaterial, amount: number) {
  if (amount <= 0) return material;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTranslucency = { value: amount };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uTranslucency;\nvoid main() {')
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV ) && defined( RE_IndirectDiffuse )
	iblIrradiance += uTranslucency * getIBLIrradiance( -geometryNormal );
#endif`
      );
  };
  // Programs are cached by shader source, which three cannot see through
  // onBeforeCompile. Without this two beads differing only in translucency
  // would share whichever compiled first.
  material.customProgramCacheKey = () => `translucency:${amount}`;
  return material;
}

/** Plated plastic rather than solid brass, so never quite as crisp as real metal. */
function buildMetallized(t: BeadTemplate) {
  return new THREE.MeshPhysicalMaterial({
    color: t.color ?? GOLD,
    metalness: 1,
    // The map carries the real value; the factor scales its upper bound.
    roughness: t.metal?.roughness ?? 0.13,
    roughnessMap: getMetalRoughnessMap(),
    envMapIntensity: 1.15,
  });
}

function buildTransparent(t: BeadTemplate) {
  const g = t.transparent!;
  return new THREE.MeshPhysicalMaterial({
    color: t.color,
    metalness: 0,
    roughness: g.roughness,
    transmission: g.transmission,
    thickness: g.thickness,
    ior: ACRYLIC_IOR,
    attenuationColor: new THREE.Color(g.attenuationColor ?? t.color),
    attenuationDistance: g.attenuationDistance ?? 0.5,
    // `dispersion` is left at its default of 0 deliberately: PMMA barely
    // disperses, and fire belongs to leaded crystal. Adding it would push a
    // plastic bicone towards being the thing it is not.
    //
    // No clearcoat, for the same reason it is absent from the opaque family: a
    // molded bead carries no lacquer, and the razor-sharp second lobe a coat
    // adds was what blew the highlight out to white.
    clearcoat: 0,
    // A dielectric reflecting more than the room contains is what reads as
    // permanently wet. Kept at unity; brightness belongs in the rig.
    envMapIntensity: 1,
  });
}

function buildOpaque(t: BeadTemplate) {
  const o = t.opaque ?? {};
  return withTranslucency(
    new THREE.MeshPhysicalMaterial({
      color: t.color,
      metalness: 0,
      roughness: o.roughness ?? 0.15,
      ior: ACRYLIC_IOR,
      // No clearcoat: the gloss on molded acrylic is the base specular. A coat
      // adds a second, always-sharp lobe that survives any amount of base
      // roughness, which is exactly the varnished look being designed out.
      clearcoat: 0,
      envMapIntensity: 1,
    }),
    o.translucency ?? 0.12
  );
}

/** Pearlescent lacquer over a plastic core — here the coat is really applied. */
function buildPearl(t: BeadTemplate) {
  const p = t.pearl ?? {};
  return withTranslucency(
    new THREE.MeshPhysicalMaterial({
      color: t.color,
      metalness: 0,
      roughness: p.roughness ?? 0.25,
      ior: ACRYLIC_IOR,
      // Nacre is thin film over a warm core, so the colour shift is iridescence
      // and the softness is sheen. Reaching for gloss instead is what makes CG
      // pearls look like white snooker balls.
      iridescence: p.iridescence ?? 0.4,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [100, 400],
      sheen: 1,
      sheenColor: new THREE.Color(p.sheenColor ?? '#ffe9cf'),
      sheenRoughness: 0.4,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1,
    }),
    p.translucency ?? 0.1
  );
}

function buildStone(t: BeadTemplate) {
  const s = t.stone!;
  const tex = getStoneTextures(t.id, s);
  return withTranslucency(
    new THREE.MeshPhysicalMaterial({
      map: tex.map,
      roughnessMap: tex.roughnessMap,
      bumpMap: tex.bumpMap ?? null,
      bumpScale: t.faceted ? 0.4 : 1.2,
      normalMap: tex.normalMap ?? null,

      // Aventurescence: the flecks are metal, the matrix is not, so metalness
      // rides entirely on the map. Without this they would be bright dielectric
      // dots, which is a highlight rather than a glint.
      metalnessMap: tex.metalnessMap ?? null,

      // Labradorescence: thin-film interference confined to the cleavage
      // lamellae in the mask, so the flash fires sheet by sheet rather than
      // washing over the whole bead. The high film IOR is what puts it in blue.
      iridescence: tex.iridescenceMap ? 1 : 0,
      iridescenceMap: tex.iridescenceMap ?? null,
      iridescenceIOR: 1.8,
      iridescenceThicknessRange: [180, 680],
      iridescenceThicknessMap: tex.iridescenceMap ?? null,

      // Chatoyancy: the band is not drawn anywhere. An anisotropic highlight
      // perpendicular to the fibre direction is what a cat's eye is, so it
      // forms by itself and slides as the bead turns.
      anisotropy: tex.anisotropyMap ? 0.9 : 0,
      anisotropyMap: tex.anisotropyMap ?? null,
      // Roughness lives entirely in the map's baked range.
      roughness: 1,
      // Likewise metalness, which three multiplies by the map: it has to sit at
      // 1 for the flecks to come through at all, and the map is black
      // everywhere else so the stone itself stays dielectric.
      metalness: tex.metalnessMap ? 1 : 0,
      // Opt-in. A lacquered imitation stone has a real coat; a bare one does
      // not, and defaulting it on gave every bead a varnished skin.
      clearcoat: s.clearcoat ?? 0,
      clearcoatRoughness: 0.12,
      sheen: s.sheenColor ? 1 : 0,
      sheenColor: new THREE.Color(s.sheenColor ?? '#ffffff'),
      sheenRoughness: 0.35,
      ior: ACRYLIC_IOR,
      // No flatShading: the facets are real geometry now, and flattening the
      // normals would take the rounded edges with them — which is the whole
      // reason the faceted beads read as molded rather than CG.
      envMapIntensity: 1,
    }),
    // Was `transmission`, which cost a scene render pass to bleed light through
    // a 9mm bead. The wrap term reads the same and is effectively free.
    s.translucency ?? 0
  );
}

const BUILDERS: Record<BeadFinish, (t: BeadTemplate) => THREE.MeshPhysicalMaterial> = {
  metallized: buildMetallized,
  'acrylic-transparent': buildTransparent,
  'acrylic-opaque': buildOpaque,
  'pearl-coated': buildPearl,
  'imitation-stone': buildStone,
};

export function getBeadMaterial(t: BeadTemplate): THREE.MeshPhysicalMaterial {
  let material = cache.get(t.id);
  if (!material) {
    material = BUILDERS[t.finish](t);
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
      envMapIntensity: 1.15,
    });
  }
  return bailMaterial;
}
