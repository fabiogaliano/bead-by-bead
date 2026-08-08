import { useMemo } from 'react';
import { create } from 'zustand';
import { generateId } from '@/lib/id';
import { DEFAULT_DESIGN, designOf, useStore, type Design } from '@/store/useStore';
import * as db from './db';
import { beadCount, signatureOf, type Project, type Version } from './types';
import { SEED_PROJECT_NAME, seedDesign } from './seed';

/**
 * Projects and their history. Kept apart from `useStore`, which is the strand
 * editor: one is what she is drawing, the other is where drawings are kept.
 * Undo belongs to the editor and must never reach across a project swap, which
 * is why `loadDesign` clears the history stack.
 */

type View = 'gallery' | 'editor';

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

  init: () => Promise<void>;
  createProject: (name?: string) => Promise<void>;
  openProject: (id: string) => Promise<void>;
  renameProject: (id: string, name: string) => Promise<void>;
  removeProject: (id: string) => Promise<void>;
  showGallery: () => Promise<void>;
  saveVersion: () => Promise<void>;
  restoreVersion: (id: string) => Promise<void>;
  removeVersion: (id: string) => Promise<void>;
  clearNotice: () => void;
  persistWorking: (design: Design) => Promise<void>;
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

const newProject = (name: string, working: Design): Project => ({
  id: generateId(),
  name,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  paletteIds: null,
  working,
});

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

    init: async () => {
      const projects = await db.listProjects();

      if (projects.length === 0) {
        const first = newProject(SEED_PROJECT_NAME, seedDesign());
        await db.putProject(first);
        set({ projects: [first] });
        await load(first);
        set({ ready: true, view: 'editor' });
        return;
      }

      set({ projects });
      const lastId = await db.getLastProjectId();
      await load(projects.find((p) => p.id === lastId) ?? projects[0]);
      set({ ready: true, view: 'editor' });
    },

    createProject: async (name) => {
      const project = newProject(name?.trim() || nextName(get().projects), DEFAULT_DESIGN);
      await db.putProject(project);
      set((state) => ({ projects: [project, ...state.projects] }));
      await load(project);
      set({ view: 'editor', notice: null, historyOpen: false });
    },

    openProject: async (id) => {
      const project = get().projects.find((p) => p.id === id);
      if (!project) return;
      await load(project);
      set({ view: 'editor', notice: null, historyOpen: false });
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
      const fresh = newProject(nextName([]), DEFAULT_DESIGN);
      await db.putProject(fresh);
      set({ projects: [fresh] });
      await load(fresh);
    },

    // The screen switches first and the counts arrive after. Waiting on a read
    // before showing the gallery would put a blank frame between the two.
    showGallery: async () => {
      set({ view: 'gallery', notice: null, historyOpen: false });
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
  };
});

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
