import { useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  History, LayoutGrid, type LucideIcon, Menu as MenuIcon, Redo2, Save, Undo2,
} from 'lucide-react';
import { Button } from '@/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { IslandPanel } from '@/app/island';
import { cn } from '@/lib/utils';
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

  const menuOpen = useProjects((s) => s.menuOpen);
  const setMenuOpen = useProjects((s) => s.setMenuOpen);
  const menuRef = useRef<HTMLDivElement>(null);

  const project = projects.find((p) => p.id === currentId);

  const versionLabel = current ? `v${current.n}` : latest ? `v${latest.n}` : null;

  // What a menu is owed once it is not one the platform is managing: a way out
  // that is not the button it came from. Pointerdown rather than click, so a tap
  // that lands on the strand dismisses the menu instead of placing a bead.
  useEffect(() => {
    if (!menuOpen) return;

    const dismiss = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, setMenuOpen]);

  return (
    // Keeping the strand itself, the settings panel and the inspector clear of
    // the top-left corner, which is the one part of the frame nothing hangs in.
    <div className="pointer-events-auto flex items-start justify-start gap-2">
      {/* Five controls will not share the top of a phone with the mode pill,
          which is centred on the same line and is the one thing up there that
          has to stay readable. Below `sm` they fold into the menu underneath. */}
      <div className="hidden items-start gap-2 sm:flex">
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
              {versionLabel ?? 'History'}
              {/* The dot is the only unsaved marker on the canvas, so it sits on
                  the control that leads to where saving is explained. */}
              {unpinned && <span className="size-1.5 rounded-full bg-primary" />}
            </Button>
          }
        />
        <TooltipContent>Version history</TooltipContent>
      </Tooltip>
      </div>

      {/* The same island the mode pill opens into, read for the corner it sits
          in. The pill can afford to stand proud of its panel — it is wide, it is
          centred, and it carries a name. A 36px circle on a 288px slab cannot:
          it reads as a lump on the edge rather than as the thing the panel came
          out of. So the button is taken *into* the panel instead. The panel's
          top-left corner is the button's own radius and lands on the button's
          own corner, which leaves the icon exactly where it was and the two
          shapes sharing one outline. */}
      <div ref={menuRef} className="relative flex flex-col items-start sm:hidden">
        <button
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
          className={cn(
            'relative z-10 grid size-9 place-items-center rounded-full text-foreground/80',
            'transition-[background-color,color] duration-200',
            menuOpen ? 'bg-card' : 'border border-border bg-card/80 backdrop-blur'
          )}
        >
          <MenuIcon className="size-4" />
          {/* The same dot the history button wears on a wide window: folded into
              a menu, this is the only place left for it to show. */}
          {unpinned && !menuOpen && (
            <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {menuOpen && (
            <IslandPanel
              key="menu"
              // 18px is the button's own radius, so the corner the panel opens
              // from is the corner the button already had.
              style={{ borderRadius: '18px 20px 20px 20px' }}
              // Pulled up by the button's full height: the panel starts at the
              // button's top edge rather than under its chin, which is what puts
              // the two on one outline instead of two.
              className="-mt-9 w-[min(18rem,calc(100vw-4rem))]"
              // The button's row, and then the list. Items carry their own left
              // padding so their icons land on the same centre line the burger
              // is on — a menu that steps in from the control that opened it
              // reads as a different thing arriving.
              contentClassName="flex flex-col pt-11 pb-2"
            >
              {/* The action is the label and the necklace's name is the context —
                  the other way round it reads as a list of one necklace. */}
              <Item icon={LayoutGrid} label="All necklaces" hint={project?.name} onClick={() => {
                setMenuOpen(false);
                void showGallery();
              }} />

              <Rule />

              {/* Undo and redo leave the menu open: they are the two things here
                  she is likely to want twice in a row, and a menu that closes
                  under the first tap makes the second one a three-tap job. */}
              <Item icon={Undo2} label="Undo" disabled={!canUndo} onClick={() => undo()} />
              <Item icon={Redo2} label="Redo" disabled={!canRedo} onClick={() => redo()} />

              <Rule />

              <Item
                icon={Save}
                label={unpinned ? `Save as v${(latest?.n ?? 0) + 1}` : 'Already saved'}
                disabled={!unpinned}
                onClick={() => {
                  setMenuOpen(false);
                  void saveVersion();
                }}
              />
              <Item icon={History} label="Version history" hint={versionLabel ?? undefined} onClick={() => {
                setMenuOpen(false);
                setHistoryOpen(true);
              }} />
            </IslandPanel>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Item({ icon: Icon, label, hint, disabled, onClick }: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 items-center gap-2.5 rounded-xl pr-3 pl-2.5 text-left text-sm transition-colors duration-150 disabled:opacity-40 active:bg-muted"
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      {label}
      {hint && <span className="ml-auto max-w-28 truncate text-xs text-muted-foreground">{hint}</span>}
    </button>
  );
}

/**
 * Held off both edges. A rule that runs into the sides divides the panel; one
 * that stops where the labels start divides the list, which is the only thing
 * in here there is to divide.
 */
function Rule() {
  return <span className="my-1 mr-3 ml-2.5 h-px bg-border" />;
}
