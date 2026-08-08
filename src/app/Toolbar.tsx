import { History, LayoutGrid, Redo2, Save, Undo2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { useStore } from '@/store/useStore';
import { useCurrentVersion, useHasUnpinnedWork, useProjects } from '@/projects/store';

export function Toolbar() {
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);

  const projects = useProjects((s) => s.projects);
  const currentId = useProjects((s) => s.currentId);
  const showGallery = useProjects((s) => s.showGallery);
  const saveVersion = useProjects((s) => s.saveVersion);
  const setHistoryOpen = useProjects((s) => s.setHistoryOpen);
  const latest = useProjects((s) => s.versions[0]);
  const unpinned = useHasUnpinnedWork();
  const current = useCurrentVersion();

  const project = projects.find((p) => p.id === currentId);

  return (
    // Keeping the strand itself, the settings panel and the inspector clear of
    // the top-left corner, which is the one part of the frame nothing hangs in.
    <div className="pointer-events-auto flex items-start justify-start gap-2">
      {/* Where she is, and the way out of it, in one control. The name is the
          button: a label beside a back arrow would be two targets for one idea. */}
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              onClick={() => void showGallery()}
              className="flex h-9 max-w-56 items-center gap-2 rounded-3xl border border-border bg-card/80 pr-4 pl-2.5 text-sm font-medium backdrop-blur transition-colors duration-150 hover:bg-card"
            >
              <LayoutGrid className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{project?.name ?? 'Necklace'}</span>
            </button>
          }
        />
        <TooltipContent>All necklaces</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            // Disabled once the wire matches the newest version, so the button
            // itself answers "have I saved this yet".
            //
            // Outline rather than filled: the one filled control on the canvas
            // is the mode pill, because that is the thing that changes what a
            // click does. A solid Save version was matching it for weight from
            // the opposite corner and winning the eye on arrival.
            <Button variant="outline" disabled={!unpinned} onClick={() => void saveVersion()}>
              <Save /> Save version
            </Button>
          }
        />
        <TooltipContent>
          {unpinned ? `Pin this as v${(latest?.n ?? 0) + 1} · ⌘S` : 'Already saved'}
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="outline" disabled={!canUndo} onClick={() => undo()} size="icon">
              <Undo2 />
            </Button>
          }
        />
        <TooltipContent>Undo · ⌘Z</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="outline" size="icon" disabled={!canRedo} onClick={() => redo()}>
              <Redo2 />
            </Button>
          }
        />
        <TooltipContent>Redo · ⇧⌘Z</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="outline" onClick={() => setHistoryOpen(true)}>
              <History />
              {/* Where she is, not how far the history goes. After restoring v1
                  this reads v1, which is the answer to the question the chip
                  actually raises. */}
              {current ? `v${current.n}` : latest ? `v${latest.n}` : 'History'}
              {/* The dot is the only unsaved marker on the canvas, so it sits on
                  the control that leads to where saving is explained. */}
              {unpinned && <span className="size-1.5 rounded-full bg-primary" />}
            </Button>
          }
        />
        <TooltipContent>Version history</TooltipContent>
      </Tooltip>
    </div>
  );
}
