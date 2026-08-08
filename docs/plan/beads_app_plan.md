# Personal Bead Necklace Designer: Execution Plan

A bespoke tool built for one person. It must be fast, must not lose work, and must feel good to use. Generic market concerns do not apply.

**Revised:** 2026-08-08, after Slice 1. Decisions are marked `D1`–`D22`, inline,
next to the thing they decide.

---

## 0. Status

**Built and working**

- 3D U-shaped wire with a real 1D contact solver (`strand/physics.ts`). Beads slide and stack. They do not pass through each other.
- Procedural bead library: 10 beads, 5 geometry kinds, gold / glass / stone finishes, procedural stone textures.
- Mirror mode, centre pendant slot, direct swap, insert between beads, remove, drag reorder.
- Undo and redo with run coalescing.
- 2D strand strip, bead inspector, wire settings, backdrops, keyboard shortcuts.
- **Projects, in IndexedDB.** Gallery with create, rename, delete. Reopens the last one.
- **Autosave.** The wire is written 400 ms after the last edit, and again if the tab hides.
- **Version history.** `v1 … vN`, restore-forward, 2D strip cards, delete.

**Not built**

- A bead gallery. `BEAD_LIBRARY` is one fixed array shown in full. — Slice 2
- Per-project palettes. `Project.paletteIds` exists and is always `null`. — Slice 2
- Comparing two versions. — Slice 3
- Cloud sync. No Cloudflare code exists. — Phase 4
- The AI bead pipeline. — Phase 5
- Naming a version. `Version.note` exists with no UI.
- Any automated test. Verification is `tsc`, `oxlint`, and manual use.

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
> holds `v1` exactly, the history shows one card, and that card is badged
> **Current**. Drawing a separate identical Working card invents a difference that
> is not there. It also answers a question the old layout could not: *where am I?*
> The toolbar chip reads `v1` for the same reason. On that card the restore button
> is gone, because it would do nothing.

> **D17 — Badge wording.** The badge reads **Current**, not "on the wire". The
> first attempt used the wire metaphor and the first person to see it asked what it
> meant. That question is the test, and it failed. A version-history badge is not
> the place to teach a new word.
>
> Note the project gallery badges the open project **Open**. Two words for two
> different relations. Align them if that ever reads as inconsistent.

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

Role mapping for the 10 beads:

| Role | Beads |
|---|---|
| Seed | lime, milk glass seeds |
| Spacer | gold rondelle, double, tube, ring |
| Focal | peach stone, moonstone, faceted quartz |
| Charm | gold heart |

> **D12 — New project starts on its own screen, by choosing its beads.**
> *Revised twice on 2026-08-08, during Slice 2. Supersedes the original D12.*
>
> **New necklace** opens a step of its own: *"What is this necklace made of?"*
> She picks beads, then presses **Start necklace**. Only then is the project
> written. Choosing the materials is the first real decision in making a piece,
> so the tool asks for it rather than handing over the whole library.
>
> ```
> [Your necklaces]  -- New necklace -->  [What is this necklace made of?]
>                                          role groups + filters
>                                          3 of 10 picked
>                        <-- Back --        [Select all]  [Start necklace]
>                                                              |
>                                                              v
>                                                          the wire
> ```
>
> **Why a screen and not the gallery sheet.** The first build of this reversal
> reused the sheet: a new project opened the editor with the Bead Gallery already
> up. It was confusing, and the reason is the verb. A sheet is *dismissed*, and
> dismissing reads as backing out, not as committing. There was nothing to press
> that meant *yes, this one* — she had to close a panel to proceed, which is the
> gesture for abandoning it. Starting a piece needs a button that says so.
>
> **Nothing is written until she confirms.** Cancel leaves no record. The earlier
> build created the project first, so backing out left an empty necklace behind
> for her to find and delete later.
>
> **Start is disabled at zero beads.** This is where the original D12's worry —
> an empty dock is a dead end — actually gets caught, and it costs one disabled
> button instead of a rule.
>
> Two exceptions keep every bead. The **seeded first project**, whose strand is
> already built from nine of them, so an empty palette would contradict the
> necklace on the wire. And the **replacement project** made when she deletes her
> last one: she did not ask for a new necklace and must not be made to furnish
> one before the wire comes back. A reload never re-opens the step; reopening a
> project is not starting one.

### Mirror mode

Unchanged. On by default. The exact centre slot ignores mirror mode, so a single focal bead can sit there.

---

## 3. Technical architecture

### Storage

> **D3 — Local first.** Store everything in **IndexedDB**. No account, no network, no cost, works offline, ships now. Design the record shape so a Cloudflare sync drops in later without a rewrite. Cloudflare moves to Phase 4.

Record shape, as built. Types live in `store/useStore.ts` and `projects/types.ts`.

```ts
// The piece itself
Strand   { leftBeads: BeadConfig[], rightBeads: BeadConfig[], centerBead: BeadConfig | null }
Design   extends Strand { wireThickness, wireLength, wireType }

// IndexedDB "beads", version 1
projects { id, name, createdAt, updatedAt, paletteIds: string[] | null, working: Design }
versions { id, projectId, n, note?, createdAt, design: Design }   index: byProject
meta     { key, value }                                           holds lastProjectId
```

The Working Strand is **not** its own store. It is `Project.working`, so an
autosave is one write and can never fall out of step with its project.

> **D18 — Wire settings are part of a Design.** Thickness, length and material sit
> beside the beads, not in app settings. The same sequence on a gold chain and on
> black cord is not the same necklace, so a version that dropped them would restore
> something incomplete.
>
> Backdrop and Mirror stay outside a Design on the same reasoning inverted: one is
> how the workshop is lit, the other is how she edits. Neither is a property of the
> piece, so neither is undone or restored.

> **D19 — Undo never crosses a project swap.** `loadDesign` wipes the undo stack.
> Without that, pressing undo just after opening a project would pull the previous
> project's beads onto this wire.

Identity is by **signature**, not by object equality. `signatureOf(design)` hashes
the bead sequence and wire settings while ignoring instance ids, because ids are
reissued on every load — comparing them would mark every restored design as
changed. The signature drives three things: the autosave skip, the Save button's
disabled state, and `D5a`.

Every record carries `id` and a timestamp, so the Phase 4 sync can resolve
conflicts by last-write-wins with no migration.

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

Shipped:

- IndexedDB layer with the record shape above `D3`.
- Project gallery: list, create, rename, delete `D4`.
- Reopens the last project on load `D4`.
- Autosaves the Working Strand, and flushes when the tab hides `D13`.
- **Save version** pins `v1 … vN`, also on ⌘S `D1` `D2`.
- Version history panel with 2D strip cards `D10` `D14` `D16` `D17`.
- Restore forward, pinning only unkept work `D5` `D5a`.

The dock was untouched, as planned.

**Not built, deferred:** naming a version. The record has a `note` field and no UI.
`v1`, `v2`, `v3` carried the whole load in testing, so a name is not yet earning
its place. Revisit once a project has enough versions to get lost in.

**Two bugs were found by the user, not by the agent**, and both were logic the
compiler cannot see: `D5a` and `D16`. Treat anything in this project as unproven
until someone has clicked it.

### Slice 2 — Bead gallery and palette — **DONE** (2026-08-08)

- Add `role` and `colorFamily` to `BeadTemplate`. Fill in for every bead `D7`.
- Split built-in and custom bead sources `D6`.
- Bead Gallery sheet, grouped by role, filtered by material and colour `D7` `D9`.
- The dock reads the project palette. Add and remove beads `D8` `D12`.
- A new project gets its own bead-picking step `D12`, revised twice mid-slice.

**Library trimmed 12 → 10.** Two beads were near-duplicates of another and were
cut, along with the seed strand's references to them:

| Cut | Because |
|---|---|
| Cream Glass Seed | Byte-identical geometry to Milk Glass Seed. `#e8d7b4` against `#f2ece2` — two pale neutrals. |
| Gold Crimp | Same `barrel` kind as Gold Tube, only smaller, and `#eec24f` against `#f0c14b` reads as one colour. Size and width are already adjustable per bead, so a crimp *is* a small tube. |

Removing Cream took the **Cream** filter chip with it and needed no other edit,
because the facet row is derived from what the library holds `D22`.

**Kept, though it is the closest remaining pair:** Moonstone and Faceted Quartz
are both pale stone rondelles of nearly the same size. Each is the only bead
using a distinct renderer path — translucency with a blue sheen, against
low-poly flat shading — so cutting either would leave a dead branch and less
variety, not more. Say if you want one gone anyway.

New files: `beads/registry.ts`, `beads/facets.ts`, `app/BeadGallery.tsx`.

`BEAD_LIBRARY` is now `BUILTIN_BEADS`, and `findBead` moved to `registry.ts`. The
library is built-in plus custom, so the old name described only half of it.

> **D20 — The registry is a plain Map, not a hook.** `findBead` is called inside
> the render loop by `Bead.tsx` and `Wire.tsx`. It cannot await and it cannot be
> a hook, so the merged list is mirrored into a module-level Map that `init()`
> fills before `ready` releases the first frame.

> **D21 — Material is `finish`.** No new field. `gold | glass | stone` already
> is the chip row the plan drew.

> **D22 — Colour families are a closed list, rendered from what exists.** The
> type holds sixteen families so a future bead has somewhere to go; the filter
> row only offers the five the library actually holds. A chip with no results
> behind it is a dead end. Gold is both a material and a colour: they coincide
> today and separate the day a gold-plated enamel bead arrives.

**Custom beads: plumbing only.** The `beads` object store, the merge, and
incremental thumbnails are built. The table is empty and nothing writes to it
yet. Phase 5 fills it with no rewrite.

**Two bugs found in Slice 1 while testing this slice, both fixed:**

- `StrictMode` runs the init effect twice. Both calls read an empty database
  before either wrote, so a first-ever load created **two identical seed
  projects**. `init` now holds its own promise so the second caller waits.
- Keyboard shortcuts stayed live under the history panel and the project
  gallery. Backspace deleted a bead on a wire she could not see, and Escape
  closed a panel and disarmed the palette in one press.

### Slice 3 — Compare

Two versions side by side. Needs a second wire in the scene, so it is real 3D layout work on top of the rest.

### Phase 4 — Cloudflare sync

Pages, Workers, D1. Sync the IndexedDB records up. The record shape from `D3` makes this additive.

### Phase 5 — AI pipeline

As section 4.

---

## 6. Open items

**Closed by Slice 2**

- ~~The colour family list~~ — settled by `D22`. Sixteen families in the type,
  five rendered. Gold is both a material and a colour.
- ~~Fixed four roles or an open list~~ — fixed at four `D7`. An open list would
  need its own editor and there is nothing yet that would fill it.

**Blocking Slice 3**

- Nothing identified. Compare needs a second wire in the scene, which is real 3D
  layout work and not blocked on a decision.

**Not blocking anything**

- Naming a version. Deferred out of Slice 1, on purpose.
- No automated tests. Slice 2 was verified by driving a real browser, which
  caught two Slice 1 bugs the compiler could not see. That is not a substitute
  for a test suite; it is a reason to want one.
- A name search in the Bead Gallery. Facets carry 10 beads. Revisit near 40.
- Two "you are here" badges use different words: **Open** for a project, **Current**
  for a version `D17`.
- The bundle is ~1.5 MB, over Vite's warning line. No code splitting yet.
- No test setup exists. Vitest is not installed.
- Old databases may hold duplicate versions created before `D5a` was fixed. There
  is no cleanup action; delete them by hand.
