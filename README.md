# bead by bead

bead by bead is a tool to design a bead necklace in 3D. You put a bead on the wire. The bead falls and stops against the bead below it. You keep the strands that you like.

![Four necklaces from bead by bead](docs/four-strands-claude.png)

The tool is live at [beads.fabiogaliano.com](https://beads.fabiogaliano.com).

## Functions

**The wire.** The wire has a U shape. A solver holds each bead against the next bead. One bead cannot go through another bead.

**The beads.** The library has 22 beads. Each bead has a role, a colour, and one of five finishes. The roles are seed, spacer, focal, and charm. The finishes are transparent acrylic, opaque acrylic, pearl, metal, and stone.

**Mirror mode.** Mirror mode is on at the start. You add a bead on one side. The tool adds the same bead on the other side. The centre slot ignores mirror mode. One focal bead can hang there.

**Projects.** A project holds a palette and a list of versions. The browser keeps all projects in IndexedDB. There is no account and no network.

**Autosave.** The tool writes the strand 400 ms after your last change. The tool also writes the strand when you hide the tab.

**Versions.** Click **Save version** to keep the strand. The tool gives the strand the next number: v1, v2, v3. Open an old version to put it back on the wire. The tool first keeps your unsaved work as a new version. You cannot lose work.

**Undo.** Undo and redo apply to all changes on the wire.

## Before you start

You must have these items:

- Bun 1.2 or later
- A browser with WebGL 2

## Installation

Install the dependencies:

```sh
bun install
```

## Operation

Start the development server:

```sh
bun run dev
```

The server starts at `http://localhost:5173`.

Make a production build:

```sh
bun run build
```

Show the production build:

```sh
bun run preview
```

Check the code:

```sh
bun run lint
```

## Keys

The keys operate on the wire. If a panel covers the wire, the keys do nothing.

| Key | Function |
| --- | --- |
| `Cmd`/`Ctrl` + `Z` | Undo the last change |
| `Cmd`/`Ctrl` + `Shift` + `Z` | Do the change again |
| `Cmd`/`Ctrl` + `Y` | Do the change again |
| `Cmd`/`Ctrl` + `S` | Save a version |
| `Backspace` or `Delete` | Remove the selected bead |
| `Escape` | Release the selected bead. Press again to release the palette bead |

## Deployment

Cloudflare Workers holds the files of the build. The Worker name and the custom domain are in `wrangler.jsonc`.

Make the build:

```sh
bun run build
```

Send the build to Cloudflare:

```sh
bunx wrangler deploy
```

Do not change the Worker name. A different name makes a different Worker, and the custom domain stays on the old one.

## Structure

| Directory | Content |
| --- | --- |
| `src/strand/` | The 3D scene, the wire, the solver, and the bead controls |
| `src/beads/` | The bead library, the geometry, the materials, and the palette |
| `src/projects/` | The projects, the database, the autosave, and the versions |
| `src/app/` | The toolbar, the dock, the settings, and the keys |
| `src/ui/` | The basic components |
| `src/studio/` | The lights and the backdrops |
| `docs/plan/` | The execution plan and the decisions |

## Technology

React 19, TypeScript, and Vite. The 3D scene uses three.js with React Three Fiber. The state is in Zustand. The interface uses Tailwind CSS, Base UI, and Framer Motion.

## Limits

- There are no automated tests. Use `bun run build` and `bun run lint` to check the code.
- The tool keeps all data in the browser. If you clear the browser data, you lose the projects.

## The name

You do not design a necklace in one step. You make it bead by bead.
