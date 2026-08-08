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
 * This colour is only ever seen *reflected*, and it sets the floor for every
 * mirror direction that doesn't hit a light — so it is the single strongest
 * control over how glossy the beads read.
 *
 * It used to be a near-black warm grey, which kept gold looking like gold but
 * cost everything else: against a dark surround a bright source can only
 * resolve as a blown pinpoint beside a dead-black gap, with no mid-tone in
 * between, and that contrast is what makes any finish read as wet. The
 * reference sheets are shot in a lightbox, so the surround is now bright enough
 * to be the fill and the sources only shape it.
 */
export const STUDIO_BACKGROUND = '#4c4740';

/**
 * Large panels, but a strong key-to-fill ratio. These are two separate
 * controls and it is easy to confuse them: *panel size* decides whether a
 * highlight is a soft gradient or a white dot, while *the ratio between key
 * and fill* decides whether the bead has form at all.
 *
 * A pale bead is the case that proves it. Albedo near 0.95 means diffuse
 * dominates and the 4% dielectric specular cannot compete, so a white bead has
 * nothing to shade with except the direction the light comes from — flatten the
 * ratio and it stops being a sphere. Roughly 4:1 here, with the panels kept
 * oversized so the softness survives.
 */
export const STUDIO_LIGHTS: StudioLight[] = [
  // Key softbox, high and to camera left
  { form: 'rect', intensity: 4.6, color: '#fffaf2', position: [-2.5, 6, 2.5], scale: [14, 7] },
  // Long side strips — these are the highlights that travel across the gold
  { form: 'rect', intensity: 2.9, color: '#ffffff', position: [-6, 1.5, 2.5], scale: [13, 6] },
  { form: 'rect', intensity: 1.5, color: '#eef3ff', position: [6, 0.5, 2], scale: [13, 5] },
  // Warm bounce. Deliberately weak: this is the shadow side, and lifting it to
  // match the key is what erased the form.
  { form: 'rect', intensity: 0.9, color: '#ffe6c8', position: [1.5, -6, 2], scale: [12, 5] },
  // Rim behind, separating the beads from the background
  { form: 'rect', intensity: 1.4, color: '#ffffff', position: [0, 1, -6], scale: [12, 8] },
  // Front fill. A polished surface facing the camera mirrors whatever is behind
  // the camera, so without this card flat charms reflect empty space and read
  // as solid black. Product shoots use a bounce card here for the same reason.
  { form: 'rect', intensity: 1.2, color: '#fff8ee', position: [0, 0, 9], scale: [18, 11] },
  // One soft accent, kept wide. The pair of small hard circles that used to sit
  // here were the direct cause of the pinpoint blowouts on the round stones.
  { form: 'circle', intensity: 2.4, color: '#ffffff', position: [-3, 3.5, 4.5], scale: [3.2, 3.2] },
];
