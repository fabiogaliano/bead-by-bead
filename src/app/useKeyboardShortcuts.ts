import { useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { useProjects } from '@/projects/store';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * Whether something is covering the wire. These shortcuts all act on the strand,
 * and the strand is not what she is looking at — Backspace would remove a bead
 * off-screen, and Escape would close a panel and disarm the palette in one press
 * when only the first was asked for. Each overlay owns its own Escape.
 */
const overlaid = () => {
  const projects = useProjects.getState();
  return projects.view !== 'editor' || projects.historyOpen || projects.galleryOpen;
};

/**
 * Undo is what makes the modeless canvas safe to explore: every edit is one
 * click away, so every edit has to be one keystroke away from being undone.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || overlaid()) return;
      const store = useStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      // The browser's own Save is meaningless here, and the muscle memory it
      // trains is exactly the one this button wants.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void useProjects.getState().saveVersion();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        if (!store.selectedBeadId) return;
        e.preventDefault();
        store.removeSelected();
        return;
      }

      if (e.key === 'Escape') {
        // One key backs all the way out: drop the focused bead first, then the
        // loaded palette bead, so Escape never feels like it did nothing.
        if (store.selectedBeadId) store.selectBead(null);
        else if (store.armed) store.disarm();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
