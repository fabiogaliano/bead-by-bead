import { generateId } from '@/lib/id';
import { DEFAULT_DESIGN, type BeadConfig, type Design } from '@/store/useStore';

const arrangement = (beadIds: string[]): BeadConfig[] =>
  beadIds.map((beadId) => ({ id: generateId(), beadId }));

const ARM = [
  'gold-rondelle', 'green-seed', 'gold-ring', 'moonstone', 'gold-double', 'white-seed',
  'gold-tube', 'peach-stone', 'gold-ring', 'green-seed', 'faceted-quartz', 'gold-rondelle',
];

/**
 * The first run lands on a finished strand rather than a bare wire. An empty
 * first project would hide every feature at once — nothing to restore, nothing
 * to compare, no sense of what the tool is for.
 */
export const SEED_PROJECT_NAME = 'Mixed Strand';

export const seedDesign = (): Design => ({
  ...DEFAULT_DESIGN,
  leftBeads: arrangement(ARM),
  rightBeads: arrangement(ARM),
  centerBead: { id: generateId(), beadId: 'gold-heart' },
});
