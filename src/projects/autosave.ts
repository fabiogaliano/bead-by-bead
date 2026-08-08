import { useEffect } from 'react';
import { designOf, useStore, type Design } from '@/store/useStore';
import { isUnsaved, useProjects } from './store';

/** Long enough to swallow a slider drag, short enough that a stray tab close costs nothing. */
const IDLE_MS = 400;

/**
 * Cheap first pass. The store publishes on every hover change, and those fire
 * per pointer move — building a signature that often would mean stringifying
 * the whole strand while the cursor travels across it.
 */
const sameShape = (a: Design, b: Design) =>
  a.leftBeads === b.leftBeads &&
  a.rightBeads === b.rightBeads &&
  a.centerBead === b.centerBead &&
  a.wireThickness === b.wireThickness &&
  a.wireLength === b.wireLength &&
  a.wireType === b.wireType;

export function useAutosave() {
  useEffect(() => {
    let timer: number | undefined;
    let seen: Design | null = null;

    const flush = () => {
      window.clearTimeout(timer);
      timer = undefined;
      const design = designOf(useStore.getState());
      if (isUnsaved(design)) void useProjects.getState().persistWorking(design);
    };

    const unsubscribe = useStore.subscribe(() => {
      const design = designOf(useStore.getState());
      if (seen && sameShape(seen, design)) return;
      seen = design;
      if (!isUnsaved(design)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, IDLE_MS);
    });

    // A tab that is closing never goes idle, so the pending write would die with
    // it. `pagehide` is the one event that fires on iOS Safari as well.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);

    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
}
