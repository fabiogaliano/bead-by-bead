import { useMemo } from 'react';
import { create } from 'zustand';
import { generateId } from '@/lib/id';
import { isCompact } from '@/lib/viewport';
import type { BeadTemplate } from '@/beads/library';
import { useBeadRegistry } from '@/beads/registry';
import { DEFAULT_DESIGN, designOf, useStore, type Design } from '@/store/useStore';
import * as db from './db';
import { beadCount, signatureOf, type Project, type Version } from './types';

/**
 * Projects and their history. Kept apart from `useStore`, which is the strand
 * editor: one is what she is drawing, the other is where drawings are kept.
 * Undo belongs to the editor and must never reach across a project swap, which
 * is why `loadDesign` clears the history stack.
 */

/** `setup` is picking the beads for a necklace that does not exist yet `D12`. */
type View = 'gallery' | 'editor' | 'setup';

interface ProjectsState {
  ready: boolean;
  view: View;
  projects: Project[];
  /** Versions of the open project only, newest first. */
  versions: Version[];
  /** How many versions each project has, for the gallery cards. */
  versionCounts: Record<string, number>;
  currentId: string | null;
  /** Says what a restore just did. The list clears it after a few seconds. */
  notice: string | null;
  historyOpen: boolean;
  setHistoryOpen: (open: boolean) => void;
  galleryOpen: boolean;
  setGalleryOpen: (open: boolean) => void;
  /**
   * Unlike the two above, these survive leaving the editor and coming back.
   * Folding a panel away is a decision about how she wants to work, not a
   * transient overlay, so opening a different necklace must not undo it.
   */
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  /**
   * The phone's toolbar menu. It lives here rather than in the toolbar because
   * the mode pill has to know: both open into the same band of the frame, and
   * two of them at once is one too many islands.
   */
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;

  init: () => Promise<void>;
  /** Opens the bead picking step. Writes nothing `D12`. */
  beginNewProject: () => void;
  /** Writes the project and opens it, with the beads she picked as its palette. */
  confirmNewProject: (beadIds: string[]) => Promise<void>;
  cancelNewProject: () => void;
  openProject: (id: string) => Promise<void>;
  renameProject: (id: string, name: string) => Promise<void>;
  removeProject: (id: string) => Promise<void>;
  showGallery: () => Promise<void>;
  saveVersion: () => Promise<void>;
  restoreVersion: (id: string) => Promise<void>;
  removeVersion: (id: string) => Promise<void>;
  clearNotice: () => void;
  persistWorking: (design: Design) => Promise<void>;
  /** Adds the bead to this project's palette, or removes it `D8`. */
  togglePaletteBead: (beadId: string) => Promise<void>;
}

/**
 * The signature the autosaver last wrote. Loading a project would otherwise
 * look like an edit to the subscriber and write straight back over itself.
 */
let savedSignature = '';

export const markSaved = (design: Design) => {
  savedSignature = signatureOf(design);
};

export const isUnsaved = (design: Design) => signatureOf(design) !== savedSignature;

/** The version already holding this exact piece, if there is one. */
const capturedBy = (versions: Version[], design: Design): Version | undefined => {
  const signature = signatureOf(design);
  return versions.find((v) => signatureOf(v.design) === signature);
};

const nextName = (projects: Project[]) => {
  const taken = new Set(projects.map((p) => p.name));
  for (let n = projects.length + 1; ; n++) {
    const name = `Necklace ${n}`;
    if (!taken.has(name)) return name;
  }
};

/**
 * `paletteIds` is always passed, never defaulted. Every necklace now starts at
 * the picker, so the beads she chose there are the ones it gets; `null` still
 * means every bead and is what projects written before the picker existed hold.
 * Leaving a default here is how a project ends up on the wire with an empty
 * dock and no picker in front of it.
 */
const newProject = (
  name: string,
  working: Design,
  paletteIds: string[] | null
): Project => ({
  id: generateId(),
  name,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  paletteIds,
  working,
});

/**
 * The one and only startup read. `init` is called from an effect, and React's
 * StrictMode runs effects twice in development — two calls both reached
 * `listProjects()` before either wrote, both saw an empty database, and both
 * seeded. A first load produced two identical projects.
 *
 * Holding the promise rather than a boolean is what makes the second caller
 * wait for the first instead of racing past it.
 */
let booting: Promise<void> | null = null;

export const useProjects = create<ProjectsState>((set, get) => {
  /** Puts a project on the wire without deciding which screen she is on. */
  const load = async (project: Project) => {
    useStore.getState().loadDesign(project.working);
    markSaved(project.working);
    const versions = await db.listVersions(project.id);
    await db.setLastProjectId(project.id);
    set({ currentId: project.id, versions });
  };

  /** Pins whatever is on the wire as the next number. Returns what it wrote. */
  const pin = async (projectId: string, design: Design): Promise<Version> => {
    const version: Version = {
      id: generateId(),
      projectId,
      n: (get().versions[0]?.n ?? 0) + 1,
      createdAt: Date.now(),
      design,
    };
    await db.putVersion(version);
    set((state) => ({ versions: [version, ...state.versions] }));
    return version;
  };

  return {
    ready: false,
    view: 'editor',
    projects: [],
    versions: [],
    versionCounts: {},
    currentId: null,
    notice: null,
    historyOpen: false,
    setHistoryOpen: (open) => set({ historyOpen: open }),
    galleryOpen: false,
    setGalleryOpen: (open) => set({ galleryOpen: open }),
    // Tucked away on a phone to begin with. Beside the wire it is a panel;
    // over it, it is a lid, and the first thing she should see is the necklace.
    settingsOpen: !isCompact(),
    setSettingsOpen: (open) => set({ settingsOpen: open }),
    inspectorOpen: true,
    setInspectorOpen: (open) => set({ inspectorOpen: open }),
    menuOpen: false,
    setMenuOpen: (open) => set({ menuOpen: open }),

    init: () => (booting ??= (async () => {
      // Before anything is put on the wire. `findBead` is synchronous and runs
      // inside the render loop, so the registry has to be whole by the first
      // frame — `ready` is what holds that frame back.
      useBeadRegistry.getState().setCustomBeads(await db.listCustomBeads());

      const projects = await db.listProjects();

      // A first run lands on an empty shelf rather than on a strand nobody
      // made. Seeding one put a necklace she has to recognise as not hers, and
      // then delete, between her and starting her own.
      if (projects.length === 0) {
        set({ ready: true, view: 'gallery' });
        return;
      }

      set({ projects });
      const lastId = await db.getLastProjectId();
      await load(projects.find((p) => p.id === lastId) ?? projects[0]);
      set({ ready: true, view: 'editor' });
    })()),

    beginNewProject: () =>
      set({ view: 'setup', notice: null, historyOpen: false, galleryOpen: false }),

    // Nothing was written, so there is nothing to undo. The wire still holds
    // whichever project was open before she pressed New.
    cancelNewProject: () => set({ view: 'gallery' }),

    confirmNewProject: async (beadIds) => {
      if (beadIds.length === 0) return;

      // Stored in library order, not click order, so the dock reads the same way
      // in every project regardless of the order she happened to pick them.
      const chosen = new Set(beadIds);
      const palette = useBeadRegistry
        .getState()
        .beads.map((bead) => bead.id)
        .filter((id) => chosen.has(id));

      const project = newProject(nextName(get().projects), DEFAULT_DESIGN, palette);
      await db.putProject(project);
      set((state) => ({ projects: [project, ...state.projects] }));
      await load(project);
      set({ view: 'editor', notice: null, historyOpen: false, galleryOpen: false });

      // The dock is new, so the loaded bead almost certainly is not in it. Point
      // at the first one she picked rather than at whatever the last project left
      // selected, which she would have no way of seeing.
      useStore.setState({ activeBeadId: palette[0], armed: false });
    },

    openProject: async (id) => {
      const project = get().projects.find((p) => p.id === id);
      if (!project) return;
      await load(project);
      set({ view: 'editor', notice: null, historyOpen: false, galleryOpen: false });
    },

    renameProject: async (id, name) => {
      const trimmed = name.trim();
      const project = get().projects.find((p) => p.id === id);
      if (!project || !trimmed || trimmed === project.name) return;
      const next = { ...project, name: trimmed, updatedAt: Date.now() };
      await db.putProject(next);
      set((state) => ({ projects: state.projects.map((p) => (p.id === id ? next : p)) }));
    },

    removeProject: async (id) => {
      await db.deleteProject(id);
      const remaining = get().projects.filter((p) => p.id !== id);
      set({ projects: remaining });

      if (get().currentId !== id) return;

      // The editor is still holding the strand that was just deleted, so it has
      // to be given something else before she can go back to it.
      if (remaining.length > 0) {
        await load(remaining[0]);
        return;
      }

      // She deleted her last one, so there is nothing to go back to and the
      // empty shelf is the honest answer. Conjuring a replacement here would
      // hand back a necklace at the moment she asked for none.
      //
      // Clearing the wire as well as the pointer: `markSaved` is what stops the
      // autosaver treating the leftover strand as an unsaved edit and retrying
      // it on every change until she opens something.
      useStore.getState().loadDesign(DEFAULT_DESIGN);
      markSaved(DEFAULT_DESIGN);
      set({ currentId: null, versions: [] });
    },

    // The screen switches first and the counts arrive after. Waiting on a read
    // before showing the gallery would put a blank frame between the two.
    showGallery: async () => {
      set({ view: 'gallery', notice: null, historyOpen: false, galleryOpen: false });
      const counts = await Promise.all(
        get().projects.map(async (p) => [p.id, await db.countVersions(p.id)] as const)
      );
      set({ versionCounts: Object.fromEntries(counts) });
    },

    saveVersion: async () => {
      const { currentId, versions } = get();
      if (!currentId) return;
      const design = designOf(useStore.getState());
      if (beadCount(design) === 0) return;

      // The button is already disabled here, but ⌘S is not, and a duplicate
      // version is worse than a refusal — it makes the history harder to read
      // without recording anything new.
      const existing = capturedBy(versions, design);
      if (existing) {
        set({ notice: `Already saved as v${existing.n}.` });
        return;
      }

      const version = await pin(currentId, design);
      set({ notice: `Saved as v${version.n}.` });
    },

    restoreVersion: async (id) => {
      const { currentId, versions } = get();
      const target = versions.find((v) => v.id === id);
      if (!currentId || !target) return;

      const current = designOf(useStore.getState());
      // Keep the wire only if no version holds this piece already. Comparing
      // against the newest version alone made browsing the history expensive:
      // stepping v1 -> v2 pinned a copy of v1, because v1 is not v3. Nothing is
      // at risk when the strand on the wire is one she restored a moment ago.
      const alreadyKept = beadCount(current) === 0 || capturedBy(versions, current);
      const kept = alreadyKept ? null : await pin(currentId, current);

      useStore.getState().loadDesign(target.design);
      await get().persistWorking(target.design);

      set({
        notice: kept
          ? `Restored v${target.n}. Your work was saved as v${kept.n}.`
          : `Restored v${target.n}.`,
      });
    },

    removeVersion: async (id) => {
      await db.deleteVersion(id);
      // Numbers are not reissued. v3 stays v3 even if v2 is gone, so a number
      // she wrote down somewhere still points at the same piece.
      set((state) => ({ versions: state.versions.filter((v) => v.id !== id) }));
    },

    clearNotice: () => set({ notice: null }),

    persistWorking: async (design) => {
      const { currentId, projects } = get();
      const project = projects.find((p) => p.id === currentId);
      if (!project) return;
      const next = { ...project, working: design, updatedAt: Date.now() };
      await db.putProject(next);
      markSaved(design);
      set((state) => ({ projects: state.projects.map((p) => (p.id === next.id ? next : p)) }));
    },

    togglePaletteBead: async (beadId) => {
      const { currentId, projects } = get();
      const project = projects.find((p) => p.id === currentId);
      if (!project) return;

      const library = useBeadRegistry.getState().beads.map((b) => b.id);
      // `null` is every bead `D12`. The first edit materialises the list, and it
      // stays materialised — collapsing back to `null` when all are selected
      // would quietly re-subscribe her to beads a future app update ships.
      const chosen = new Set(project.paletteIds ?? library);
      if (chosen.has(beadId)) chosen.delete(beadId);
      else chosen.add(beadId);

      // Rebuilt in library order rather than click order, so adding a bead
      // never reshuffles the dock she has already learned the shape of.
      const next = {
        ...project,
        paletteIds: library.filter((id) => chosen.has(id)),
        updatedAt: Date.now(),
      };
      await db.putProject(next);
      set((state) => ({ projects: state.projects.map((p) => (p.id === next.id ? next : p)) }));

      // Keep the loaded bead inside the dock. Removing the loaded one would arm
      // a click with a bead she can no longer see; adding one back to a palette
      // whose loaded bead is already gone would leave the inspector editing the
      // defaults of a bead she cannot reach. Both end with an unreachable
      // selection, so both are answered here.
      const palette = next.paletteIds ?? [];
      const active = useStore.getState().activeBeadId;
      if (!palette.includes(active)) {
        const fallback = chosen.has(beadId) ? beadId : palette[0];
        // An empty palette has nothing to point at, so the stale id stands
        // until she adds a bead — at which point this runs again.
        if (fallback) useStore.setState({ activeBeadId: fallback, armed: false });
      }
    },
  };
});

/** The open project, or nothing before `init` has finished. */
export function useCurrentProject(): Project | undefined {
  const currentId = useProjects((s) => s.currentId);
  const projects = useProjects((s) => s.projects);
  return projects.find((p) => p.id === currentId);
}

/**
 * The beads in the dock `D8`. Resolved against the registry rather than trusted
 * as ids, so a palette that still names a deleted bead shows what survives
 * instead of a gap.
 */
export function usePaletteBeads(): BeadTemplate[] {
  const project = useCurrentProject();
  const library = useBeadRegistry((s) => s.beads);
  const paletteIds = project?.paletteIds ?? null;

  return useMemo(() => {
    if (!paletteIds) return library;
    const chosen = new Set(paletteIds);
    return library.filter((bead) => chosen.has(bead.id));
  }, [library, paletteIds]);
}

/** Membership test for the bead gallery's cards. */
export function usePaletteIds(): Set<string> {
  const project = useCurrentProject();
  const library = useBeadRegistry((s) => s.beads);
  const paletteIds = project?.paletteIds ?? null;

  return useMemo(
    () => new Set(paletteIds ?? library.map((bead) => bead.id)),
    [library, paletteIds]
  );
}

/** The piece currently on the wire, rebuilt whenever any part of it changes. */
export function useLiveDesign(): Design {
  const leftBeads = useStore((s) => s.leftBeads);
  const rightBeads = useStore((s) => s.rightBeads);
  const centerBead = useStore((s) => s.centerBead);
  const wireThickness = useStore((s) => s.wireThickness);
  const wireLength = useStore((s) => s.wireLength);
  const wireType = useStore((s) => s.wireType);
  return { leftBeads, rightBeads, centerBead, wireThickness, wireLength, wireType };
}

/**
 * The version whose piece is on the wire right now, if there is one. This is
 * what "where am I in the history" means, and it is why restoring does not
 * spawn a second identical card: she is not beside v1, she is on it.
 *
 * The signatures are built once per history change rather than per render,
 * because this runs on every edit and the strand is rebuilt each time.
 */
export function useCurrentVersion(): Version | undefined {
  const versions = useProjects((s) => s.versions);
  const design = useLiveDesign();
  const bySignature = useMemo(() => {
    const map = new Map<string, Version>();
    // The list is newest first, so writing every entry leaves the oldest match
    // standing — the version that first recorded a piece is the one that owns it.
    for (const version of versions) map.set(signatureOf(version.design), version);
    return map;
  }, [versions]);

  if (beadCount(design) === 0) return undefined;
  return bySignature.get(signatureOf(design));
}

/** True when the wire holds work no version has captured yet. */
export function useHasUnpinnedWork(): boolean {
  const design = useLiveDesign();
  const current = useCurrentVersion();
  return beadCount(design) > 0 && !current;
}
