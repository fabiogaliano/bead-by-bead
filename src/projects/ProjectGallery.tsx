import { useState, type KeyboardEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/utils';
import { DEFAULT_DESIGN } from '@/store/useStore';
import { StrandThumb } from './StrandThumb';
import { beadCount } from './types';
import { relativeTime } from './time';
import { useProjects } from './store';

/**
 * Every necklace she has, as strands rather than filenames. The card art is the
 * piece itself, so recognising the right project is a glance and not a read.
 */
export function ProjectGallery() {
  const projects = useProjects((s) => s.projects);
  const versionCounts = useProjects((s) => s.versionCounts);
  const currentId = useProjects((s) => s.currentId);
  const openProject = useProjects((s) => s.openProject);
  const beginNewProject = useProjects((s) => s.beginNewProject);
  const renameProject = useProjects((s) => s.renameProject);
  const removeProject = useProjects((s) => s.removeProject);

  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  /**
   * Deleting takes a whole project and all of its history, so it asks. The
   * confirm replaces the button in place rather than opening a dialog, which
   * keeps the answer next to the thing being answered about.
   */
  const [confirming, setConfirming] = useState<string | null>(null);

  const ordered = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);

  const startRename = (id: string, name: string) => {
    setConfirming(null);
    setDraft(name);
    setRenaming(id);
  };

  const commitRename = (id: string) => {
    void renameProject(id, draft);
    setRenaming(null);
  };

  const onRenameKey = (event: KeyboardEvent<HTMLInputElement>, id: string) => {
    if (event.key === 'Enter') commitRename(id);
    if (event.key === 'Escape') setRenaming(null);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 overflow-y-auto bg-background/95 backdrop-blur-xl">
      <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8">
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-balance">Your necklaces</h1>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}
            </p>
          </div>
          <Button onClick={beginNewProject}>
            <Plus /> New necklace
          </Button>
        </header>

        {/* The same card art a real project gets, drawn with nothing on it: an
            empty wire says what is missing better than an icon would, and the
            dashed edge is the language the rest of the app already uses for a
            place something goes. Repeating the header's button puts the way
            forward where the eye already is rather than back up in the corner. */}
        {ordered.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border py-16 text-center">
            {/* Half a card's height: the thumb centres its wire, and at the
                card's own h-24 the line floated a long way clear of the words
                it belongs to. */}
            <StrandThumb design={DEFAULT_DESIGN} className="h-10 w-full max-w-xs px-3" />
            <p className="mt-6 text-sm font-medium">Nothing on the bench yet.</p>
            <p className="mt-1 max-w-prose px-6 text-sm text-muted-foreground text-pretty">
              Pick your beads and start a necklace — it will show up here.
            </p>
            <Button className="mt-6" onClick={beginNewProject}>
              <Plus /> New necklace
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((project) => {
            const count = versionCounts[project.id] ?? 0;
            const open = project.id === currentId;

            return (
              <article
                key={project.id}
                className={cn(
                  'group relative overflow-hidden rounded-2xl border bg-card/50 transition-colors duration-150',
                  open ? 'border-primary/45' : 'border-border hover:border-white/25'
                )}
              >
                <button
                  onClick={() => void openProject(project.id)}
                  aria-label={`Open ${project.name}`}
                  className="block w-full cursor-pointer"
                >
                  <StrandThumb design={project.working} className="h-24 w-full px-3" />
                </button>

                <div className="flex items-center gap-1 border-t border-border/60 px-3 py-2.5">
                  {renaming === project.id ? (
                    <>
                      <input
                        autoFocus
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => onRenameKey(event, project.id)}
                        onBlur={() => commitRename(project.id)}
                        className="min-w-0 flex-1 rounded-md bg-muted/60 px-2 py-1 text-sm outline-none ring-1 ring-primary/40"
                      />
                      <button
                        aria-label="Save name"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => commitRename(project.id)}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Check className="size-3.5" />
                      </button>
                    </>
                  ) : confirming === project.id ? (
                    <>
                      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                        Delete and lose {count} {count === 1 ? 'version' : 'versions'}?
                      </span>
                      <button
                        onClick={() => {
                          setConfirming(null);
                          void removeProject(project.id);
                        }}
                        className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/15"
                      >
                        Delete
                      </button>
                      <button
                        aria-label="Keep it"
                        onClick={() => setConfirming(null)}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => void openProject(project.id)}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <span className="block truncate text-sm font-medium">{project.name}</span>
                        <span className="block truncate text-xs text-muted-foreground tabular-nums">
                          {count > 0 ? `v${count} · ` : ''}
                          {beadCount(project.working)} beads · {relativeTime(project.updatedAt)}
                        </span>
                      </button>

                      {open && (
                        <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                          Open
                        </span>
                      )}

                      {/* Held back until the card is under the cursor, so a wall
                          of cards reads as strands and not as rows of buttons. */}
                      <div className="flex shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          aria-label={`Rename ${project.name}`}
                          onClick={() => startRename(project.id, project.name)}
                          className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          aria-label={`Delete ${project.name}`}
                          onClick={() => setConfirming(project.id)}
                          className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-red-400"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
