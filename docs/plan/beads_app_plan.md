# Personal Bead Necklace Designer: Execution Plan

A bespoke tool built for one person. It must be fast, must not lose work, and must feel good to use. Generic market concerns do not apply.

**Revised:** 2026-08-08. Decisions from the design session are marked `D1`–`D15`.

---

## 0. Status

**Built and working**

- 3D U-shaped wire with a real 1D contact solver (`beadPhysics.ts`). Beads slide and stack. They do not pass through each other.
- Procedural bead library: 12 beads, 5 geometry kinds, gold / glass / stone finishes, procedural stone textures.
- Mirror mode, centre pendant slot, direct swap, insert between beads, remove, drag reorder.
- Undo and redo with run coalescing.
- 2D strand strip, bead inspector, wire settings, keyboard shortcuts.

**Not built**

- Any persistence. Refresh the page and all work is lost. This is the top problem.
- Projects. There is no way to keep two necklaces apart.
- A bead gallery. `BEAD_LIBRARY` is one fixed array shown in full.
- Cloud sync. No Cloudflare code exists.
- The AI bead pipeline.

---

## 1. Core concepts

Five words. Each word means one thing. Do not mix them.

| Term | Meaning |
|---|---|
| **Project** | One necklace idea. Holds a palette and a list of versions. |
| **Working Strand** | The live strand on the wire. Autosaves. Never lost. |
| **Version** | A pinned point in time. Numbered `v1`, `v2`, `v3`. Ordered. |
| **Bead Library** | Every bead she owns. Built-in plus custom. |
| **Palette** | The beads this project uses. A subset of the library. Shown in the dock. |

> **D1 — Labelling.** The old word "Variation" is gone. Use **Version** everywhere. The toolbar button reads **Save version**. Mixed labels break the mental model, so this rename is not optional.

---

## 2. Workflow and UX

### Opening the app

> **D4 — Entry point.** The app reopens the last project straight away. A back control at the top left opens the project gallery. She works on one necklace at a time, so a forced picker would cost a click every session.

```
OPEN APP
   |
   v
[<]  Summer Set  ·  v3
        ~~~ the wire ~~~
```

### Versions

> **D2 — Version model.** Hybrid. The Working Strand autosaves always. **Save version** pins a milestone as the next number. Versions are ordered, so the rising number gives a sense of progress.

> **D13 — Autosave timing.** Write after a 400 ms idle pause following an edit. Not per frame.

> **D14 — Gallery order.** The history shows **Working** first when it is unkept work `D16`, then versions newest to oldest.

> **D10 — Version card art.** Draw a flat 2D bead strip, reusing the existing bead thumbnails. Do not capture the 3D canvas. A strip reads like a layout sheet, costs nothing to draw, and cannot go stale.

```
+-------------------------------+
| v3                2 days ago  |
|   ooOo=o(*)o=oOoo             |
|   24 beads                    |
+-------------------------------+
```

### Restoring an old version

> **D5 — Restore forward.** Opening `v1` loads it into the Working Strand. If the
> wire held work that **no version has**, that work is pinned first as the next
> number. Nothing is ever lost and the number always goes up. An inline notice in
> the history panel says what happened: *"Restored v1. Your work was saved as v4."*

```
Before:  v1 - v2 - v3 - [working, edited]
Open v1
After:   v1 - v2 - v3 - v4 - [working = copy of v1]
                        ^ the edited work, kept
```

> **D5a — Pin only unkept work.** Compare the wire against **every** version, not
> just the newest. The first build compared against the newest alone, so browsing
> `v1 → v2 → v3` pinned a copy at every hop: on `v2` the wire held `v1`, and `v1`
> is not `v3`. Browsing a history must cost nothing. The same rule guards `⌘S`,
> which answers *"already saved as v1"* instead of writing a duplicate.

> **D16 — The Working card only exists when it is not a version.** If the wire
> holds `v1` exactly, the history shows one card, and that card is marked **on the
> wire**. Drawing a separate identical Working card invents a difference that is
> not there. It also answers a question the old layout could not: *where am I?*
> The toolbar chip reads `v1` for the same reason.

### Beads and the palette

> **D8 — Two surfaces, not one.** The **dock** shows the project palette only. The **Bead Gallery** shows the whole library. She adds a bead to the dock, or removes it. Add and remove replace the old "hide / unhide" idea, because they are easier to understand. This split is also the only way the dock survives 100 beads.

> **D9 — Gallery entry.** The `+` at the end of the dock opens the Bead Gallery as a sheet from the bottom. The wire stays visible behind it, so she keeps context.

> **D7 — Bead organisation.** Group by **role**: Seed, Spacer, Focal, Charm. Filter across all groups by material and colour family. Role is the vocabulary a maker already uses. Grouping supports browsing; the filters support narrowing. Both are needed, because she often does not know exactly which bead she wants.

```
[ All ] [Gold] [Glass] [Stone]      <- material
[ Any colour v ]                    <- colour family

SEED     o o o o o o o o
SPACER   = = = = = =
FOCAL    O O O O
CHARM    * * *
```

Role mapping for the current 12 beads:

| Role | Beads |
|---|---|
| Seed | lime, milk, cream glass seeds |
| Spacer | gold rondelle, double, tube, crimp, ring |
| Focal | peach stone, moonstone, faceted quartz |
| Charm | gold heart |

> **D12 — New project.** A new project starts with every built-in bead in its palette. She trims what she does not need. An empty dock on a new project would be a dead end.

### Mirror mode

Unchanged. On by default. The exact centre slot ignores mirror mode, so a single focal bead can sit there.

---

## 3. Technical architecture

### Storage

> **D3 — Local first.** Store everything in **IndexedDB**. No account, no network, no cost, works offline, ships now. Design the record shape so a Cloudflare sync drops in later without a rewrite. Cloudflare moves to Phase 4.

Record shape:

```ts
Project      { id, name, createdAt, updatedAt, paletteIds: string[] }
Version      { id, projectId, n, name?, note?, createdAt, strand }
WorkingStrand{ projectId, strand, updatedAt }
CustomBead   { id, ...BeadTemplate, createdAt }
AppMeta      { lastProjectId }
```

`strand` is the existing `{ leftBeads, rightBeads, centerBead }` shape. Every record carries `id` and `updatedAt` so a later sync can resolve conflicts by timestamp.

### Bead definitions

> **D6 — Split source.** Built-in beads stay as typed data files in the repo. Custom and AI-made beads live in IndexedDB. The app merges both at read time: `allBeads = builtin + custom`. Editing a built-in writes a custom copy, leaving the original intact.
>
> This means new built-in beads ship with an app update and need no migration, while the database path stays open from day one. The bead table starts empty and costs nothing.

### Frontend

- React 19 + Vite. Zustand for state. `react-three-fiber` for the wire.
- The custom 1D solver stays. It is better suited than a general physics engine, because the problem is genuinely one-dimensional.
- PWA setup is deferred. It is not blocking daily use.

### Codebase structure

> **D11 — Feature folders.** Reorganise by feature, not by file type. Adding 200 beads should touch one folder.

As built in Slice 0:

```
src/
  app/       overlay chrome: Toolbar, ModePill, Dock, SettingsPanel, shortcuts
  beads/     what a bead is: library, geometry, materials, textures, thumbnails, palette
  strand/    the wire and what sits on it: Scene, Wire, Bead, StrandStrip, physics, picking
  studio/    the shared render environment: lights, backdrops
  projects/  storage, project gallery, version timeline   [Slice 1]
  store/     zustand state
  ui/        shadcn primitives
  lib/       utils.ts (cn) only, kept for the shadcn alias
```

`studio/` exists because the live scene and the palette thumbnails must light beads
the same way. If they drifted apart, a thumbnail would stop matching the bead on the wire.

Dependencies point one way. Nothing below imports from above:

```
app        -> everything
strand     -> beads, studio, store, ui, lib
beads      -> studio, store, lib
store      -> studio
studio, ui, lib   (no local imports)
```

`beads/` must never import from `strand/`. A bead has to render in a thumbnail
with no wire present, so it cannot depend on the strand.

---

## 4. The AI procedural pipeline

Unchanged in intent. One correction.

> **D15 — Generate parameters, not code.** The LLM must emit a `BeadGeometrySpec` object, not a free-form React component. The renderer already accepts that spec. Parameters are safe to store and render, need no `eval` or dynamic import, and fit the existing pipeline as-is.

Steps:

1. **Analyse** — vision model reads a photo of a bead. Extract colours, finish, shape.
2. **Idealise** — a Worker running the `pi-imagegen` logic makes a clean studio reference image.
3. **Parameterise** — an LLM turns that image into a `BeadTemplate` JSON record.
4. **Store** — save to the custom bead table.
5. **Render** — the existing renderer draws it. No new code path.

---

## 5. Build order

Each slice works end to end on its own.

### Slice 0 — Reorganise — **DONE** (2026-08-08)

Moved 36 files into feature folders. Rewrote every import. `tsc` clean, `oxlint` clean.
The production bundle hashes did not change, which proves no behaviour changed.

Renames worth knowing:

| Was | Now |
|---|---|
| `lib/beads.ts` | `beads/library.ts` |
| `lib/beadPhysics.ts` | `strand/physics.ts` |
| `lib/studio.ts` | `studio/lights.ts` |
| `components/ui/*` | `ui/*` |

`components.json` aliases now point at `@/ui`, so `shadcn add` writes to the right place.

### Slice 1 — Storage, projects, versions — **DONE** (2026-08-08)

Built in `src/projects/`: `db.ts`, `store.ts`, `autosave.ts`, `types.ts`, `seed.ts`,
`ProjectGallery.tsx`, `VersionPanel.tsx`, `StrandThumb.tsx`, `time.ts`.
Added the `idb` dependency (1.3 kB) rather than hand-rolling IndexedDB promise
wrapping, where transaction-lifetime bugs are easy to write and hard to see.

**Not built, deferred:** naming a version. The record has a `note` field and no UI.
`v1`, `v2`, `v3` carried the whole load in testing, so a name is not yet earning
its place. Revisit once a project has enough versions to get lost in.



- IndexedDB layer with the record shape above.
- Project gallery: list, create, rename, delete.
- Reopen the last project on load `D4`.
- Autosave the Working Strand `D13`.
- **Save version** pins `v1 … vN` `D1` `D2`.
- Version gallery with 2D strip cards `D10` `D14`.
- Restore forward `D5`.

The dock is untouched in this slice.

### Slice 2 — Bead gallery and palette

- Add `role` and `colorFamily` to `BeadTemplate`. Fill in for the 12 beads `D7`.
- Split built-in and custom bead sources `D6`.
- Bead Gallery sheet, grouped by role, filtered by material and colour `D7` `D9`.
- The dock reads the project palette. Add and remove beads `D8` `D12`.

### Slice 3 — Compare

Two versions side by side. Needs a second wire in the scene, so it is real 3D layout work on top of the rest.

### Phase 4 — Cloudflare sync

Pages, Workers, D1. Sync the IndexedDB records up. The record shape from `D3` makes this additive.

### Phase 5 — AI pipeline

As section 4.

---

## 6. Open items

- **Scope of the current pass is not yet fixed.** Slice 0 + 1 is the recommended cut, because it removes the only painful flaw. Slices 0–2 is the full request minus compare. Awaiting a decision.
- Version rename and delete. Assumed in scope for Slice 1; say so if not.
- Colour family list for the filter chips is not defined yet. Needed in Slice 2.
