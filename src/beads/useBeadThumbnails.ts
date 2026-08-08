import { useEffect, useState } from 'react';
import { getBeadThumbnails } from '@/beads/thumbnails';

/**
 * Generated after mount so the first paint isn't blocked by a dozen GPU
 * renders. The generator caches, so the palette and the strand strip share one
 * offscreen context between them.
 */
export function useBeadThumbnails() {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  useEffect(() => setThumbnails(getBeadThumbnails()), []);
  return thumbnails;
}
