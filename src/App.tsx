import { useEffect } from 'react';
import { TooltipProvider } from '@/ui/tooltip';
import { Scene } from '@/strand/Scene';
import { Toolbar } from '@/app/Toolbar';
import { SettingsPanel } from '@/app/SettingsPanel';
import { BeadInspector } from '@/strand/BeadInspector';
import { ModePill } from '@/app/ModePill';
import { Dock } from '@/app/Dock';
import { findBackdrop, sweepOf } from '@/studio/backdrops';
import { useKeyboardShortcuts } from '@/app/useKeyboardShortcuts';
import { ProjectGallery } from '@/projects/ProjectGallery';
import { VersionPanel } from '@/projects/VersionPanel';
import { useAutosave } from '@/projects/autosave';
import { useProjects } from '@/projects/store';
import { useStore } from '@/store/useStore';

function App() {
  useKeyboardShortcuts();
  useAutosave();
  const backdropId = useStore((s) => s.backdropId);

  const ready = useProjects((s) => s.ready);
  const view = useProjects((s) => s.view);
  const init = useProjects((s) => s.init);
  const historyOpen = useProjects((s) => s.historyOpen);
  const setHistoryOpen = useProjects((s) => s.setHistoryOpen);

  useEffect(() => {
    void init();
  }, [init]);

  // Written to the root rather than styled onto an element, so the sweep stays
  // in the stylesheet with the rest of the theme and the canvas keeps showing
  // the page through it.
  useEffect(() => {
    document.documentElement.style.setProperty('--studio-sweep', sweepOf(findBackdrop(backdropId)));
  }, [backdropId]);

  // Holding the first frame until the last project is read costs a few
  // milliseconds and saves showing an empty wire that is about to be replaced.
  if (!ready) return null;

  return (
    <TooltipProvider>
      {/* Kept mounted behind the gallery. Tearing the canvas down would drop the
          WebGL context and pay for a full re-initialise on the way back, so it
          is parked instead: no frames render while she is picking a project. */}
      <Scene paused={view === 'gallery'} />

      {view === 'editor' && (
        // Overlay is click-through by default; each panel opts back in.
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-6">
          <Toolbar />
          <ModePill />
          <BeadInspector />
          <SettingsPanel />

          {/* Sequence editor sits directly above the beads it draws from, so
              loading a bead and placing it is one short vertical move. */}
          <Dock />
        </div>
      )}

      {view === 'gallery' && <ProjectGallery />}

      <VersionPanel open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </TooltipProvider>
  );
}

export default App;
