/**
 * The studio rig, defined as data so the live scene and the palette thumbnails
 * light beads identically. Each light is aimed at the origin by the consumer,
 * so no rotations are stored here.
 */

export interface StudioLight {
  form: 'rect' | 'circle';
  intensity: number;
  color: string;
  position: [number, number, number];
  scale: [number, number];
}

/**
 * Not black. This colour is only ever seen *reflected*, and it sets the floor
 * for every mirror direction that doesn't hit a light. Against pure black a
 * polished cylinder reflects a narrow bright band and reads as a black tube
 * with a gold stripe; a warm grey surround is what keeps gold looking gold.
 */
export const STUDIO_BACKGROUND = '#39342c';

export const STUDIO_LIGHTS: StudioLight[] = [
  // Key softbox overhead
  { form: 'rect', intensity: 9, color: '#fffaf0', position: [0, 6, 1], scale: [12, 5] },
  // Long side strips — these are the highlights that travel across the gold
  { form: 'rect', intensity: 7, color: '#ffffff', position: [-6, 1, 2], scale: [10, 3] },
  { form: 'rect', intensity: 5, color: '#e8f0ff', position: [6, 0, 1], scale: [10, 2] },
  // Warm bounce so undersides don't go dead black
  { form: 'rect', intensity: 2.2, color: '#ffd9a8', position: [0, -6, 2], scale: [10, 4] },
  // Rim behind, separating the beads from the background
  { form: 'rect', intensity: 4, color: '#ffffff', position: [0, 1, -6], scale: [8, 6] },
  // Front fill. A polished surface facing the camera mirrors whatever is behind
  // the camera, so without this card flat charms reflect empty space and read
  // as solid black. Product shoots use a bounce card here for the same reason.
  { form: 'rect', intensity: 2.6, color: '#fff6e8', position: [0, 0, 9], scale: [14, 8] },
  // Small hard sources read as specular pinpoints on the round stones
  { form: 'circle', intensity: 6, color: '#ffffff', position: [-3, 3, 4], scale: [1.4, 1.4] },
  { form: 'circle', intensity: 3, color: '#fff0dd', position: [3.5, -2, 3], scale: [1, 1] },
];
