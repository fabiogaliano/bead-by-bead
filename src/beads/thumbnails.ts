import * as THREE from 'three';
import { type BeadTemplate } from '@/beads/library';
import { getBailGeometry, getBeadGeometry, getCharmDrop } from './geometry';
import { getBailMaterial, getBeadMaterial } from './materials';
import { STUDIO_BACKGROUND, STUDIO_LIGHTS } from '@/studio/lights';

/**
 * Palette previews are rendered once from the real bead geometry and materials,
 * then handed to the UI as data URLs. Rendering them offscreen in a single
 * throwaway context — rather than giving each swatch its own <Canvas> — keeps
 * us to one extra WebGL context that is released as soon as the images exist.
 */

const SIZE = 192;

/** Grows as beads appear. A bead's preview never changes, so nothing is evicted. */
const cache: Record<string, string> = {};

/** Set once WebGL has refused. Retrying would open a context per call forever. */
let unavailable = false;

function buildEnvironmentScene() {
  const scene = new THREE.Scene();
  // Sets the floor for mirror directions that miss a light, exactly as the
  // live scene's environment background does.
  scene.background = new THREE.Color(STUDIO_BACKGROUND);
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];

  for (const light of STUDIO_LIGHTS) {
    const geometry =
      light.form === 'rect' ? new THREE.PlaneGeometry(1, 1) : new THREE.CircleGeometry(0.5, 32);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(light.color).multiplyScalar(light.intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...light.position);
    mesh.scale.set(light.scale[0], light.scale[1], 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    disposables.push(geometry, material);
  }

  return { scene, disposables };
}

function buildSubject(template: BeadTemplate) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(getBeadGeometry(template), getBeadMaterial(template));

  if (template.charm) {
    const bail = new THREE.Mesh(getBailGeometry(), getBailMaterial());
    // On the wire the bail's hole follows the tangent, which puts it edge-on to
    // a front view. Turn it to face the camera so the preview reads as a loop.
    bail.rotation.x = Math.PI / 2;
    group.add(bail);
    mesh.position.y = -getCharmDrop(template);
  }
  group.add(mesh);
  return group;
}

function render(templates: BeadTemplate[]) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setPixelRatio(1);
  // Must track Scene.tsx exactly: a preview graded differently from the live
  // bead is worse than no preview.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Cut out rather than matted: with no square behind them the previews sit
  // directly on whatever is underneath, which is what lets the palette drop its
  // container and read as beads laid on the workbench.
  renderer.setClearAlpha(0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const { scene: envScene, disposables } = buildEnvironmentScene();
  const envTarget = pmrem.fromScene(envScene, 0.03);

  const scene = new THREE.Scene();
  scene.environment = envTarget.texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();

  for (const template of templates) {
    const subject = buildSubject(template);
    scene.add(subject);

    box.setFromObject(subject);
    box.getBoundingSphere(sphere);

    // A charm reads best square-on; threaded beads are turned so the drilled
    // hole is visible, which is the whole point of showing real shapes.
    const direction = template.charm
      ? new THREE.Vector3(0.12, 0.18, 1)
      : new THREE.Vector3(0.45, 0.5, 1);
    const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.08;
    camera.position.copy(direction.normalize().multiplyScalar(distance).add(sphere.center));
    camera.lookAt(sphere.center);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    cache[template.id] = renderer.domElement.toDataURL('image/png');

    scene.remove(subject);
  }

  envTarget.dispose();
  pmrem.dispose();
  for (const item of disposables) item.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}

/**
 * Data URLs keyed by bead id. Only the beads that have no preview yet are
 * drawn, so a custom bead arriving later costs one render rather than a redraw
 * of the whole library — and the context is opened only when there is work.
 *
 * The returned record is a fresh object each call, because React state that is
 * mutated in place does not re-render.
 */
export function getBeadThumbnails(templates: BeadTemplate[]): Record<string, string> {
  const missing = unavailable ? [] : templates.filter((template) => !(template.id in cache));
  if (missing.length > 0) {
    try {
      render(missing);
    } catch {
      // No WebGL. The palette falls back to CSS swatches on its own.
      unavailable = true;
    }
  }
  return { ...cache };
}
