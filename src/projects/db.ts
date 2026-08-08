import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Project, Version } from './types';

/**
 * Everything lives in the browser. There is no account and no network, so the
 * only way to lose work is to clear site data.
 *
 * Every record carries `id` and a timestamp because Phase 4 syncs these same
 * rows to Cloudflare D1, and last-write-wins needs both. Designing that in now
 * costs nothing; retrofitting it later would mean a migration.
 */

interface BeadsDB extends DBSchema {
  projects: { key: string; value: Project };
  versions: { key: string; value: Version; indexes: { byProject: string } };
  meta: { key: string; value: { key: string; value: string } };
}

const DB_NAME = 'beads';
const DB_VERSION = 1;
const LAST_PROJECT = 'lastProjectId';

let handle: Promise<IDBPDatabase<BeadsDB>> | null = null;

const db = () => {
  handle ??= openDB<BeadsDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore('projects', { keyPath: 'id' });
      const versions = database.createObjectStore('versions', { keyPath: 'id' });
      versions.createIndex('byProject', 'projectId');
      database.createObjectStore('meta', { keyPath: 'key' });
    },
  });
  return handle;
};

/** Newest work first, which is the order the gallery shows them in. */
export async function listProjects(): Promise<Project[]> {
  const all = await (await db()).getAll('projects');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | undefined> {
  return (await db()).get('projects', id);
}

export async function putProject(project: Project): Promise<void> {
  await (await db()).put('projects', project);
}

/** Drops the project and its whole history in one transaction, or neither. */
export async function deleteProject(id: string): Promise<void> {
  const database = await db();
  const tx = database.transaction(['projects', 'versions'], 'readwrite');
  const ids = await tx.objectStore('versions').index('byProject').getAllKeys(id);
  await Promise.all([
    tx.objectStore('projects').delete(id),
    ...ids.map((key) => tx.objectStore('versions').delete(key)),
  ]);
  await tx.done;
}

/** Newest version first `D14`. */
export async function listVersions(projectId: string): Promise<Version[]> {
  const all = await (await db()).getAllFromIndex('versions', 'byProject', projectId);
  return all.sort((a, b) => b.n - a.n);
}

/** Counted through the index, so the gallery never loads a design it won't draw. */
export async function countVersions(projectId: string): Promise<number> {
  return (await db()).countFromIndex('versions', 'byProject', projectId);
}

export async function putVersion(version: Version): Promise<void> {
  await (await db()).put('versions', version);
}

export async function deleteVersion(id: string): Promise<void> {
  await (await db()).delete('versions', id);
}

export async function getLastProjectId(): Promise<string | null> {
  const row = await (await db()).get('meta', LAST_PROJECT);
  return row?.value ?? null;
}

export async function setLastProjectId(id: string): Promise<void> {
  await (await db()).put('meta', { key: LAST_PROJECT, value: id });
}
