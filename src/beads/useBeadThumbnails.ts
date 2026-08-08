import { useEffect, useState } from 'react';
import { getBeadThumbnails } from '@/beads/thumbnails';
import { useBeadRegistry } from '@/beads/registry';

/**
 * Generated after mount so the first paint isn't blocked by a dozen GPU
 * renders. The generator caches, so the palette, the gallery and the strand
 * strip share one offscreen context between them.
 *
 * Re-runs when the registry changes, which is how a custom bead gets a preview
 * without the built-ins being drawn a second time.
 */
export function useBeadThumbnails() {
  const beads = useBeadRegistry((s) => s.beads);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  useEffect(() => setThumbnails(getBeadThumbnails(beads)), [beads]);
  return thumbnails;
}
