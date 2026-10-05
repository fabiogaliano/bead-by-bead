# Demo video

| File | Spec | Use |
|---|---|---|
| `beads-demo-16x9.mp4` | 1920×1080, 60fps, 26.2s, 3.5 MB | primary post, desktop timeline, embeds |
| `beads-demo-9x16.mp4` | 1080×1920, 60fps, 27.2s, 3.6 MB | mobile-first feeds, Reels/Shorts reuse |
| `beads-demo-loop.mp4` | 1080×1080, 60fps, 2.5s, 139 KB | the bead drop on its own; autoloops in-timeline |
| `beads-demo-poster.jpg` | 1920×1080 | thumbnail / OG image |
| `beads-demo-backdrops.jpg` | 1920×1080 | one strand under plum, midnight, ash, sage |

H.264 High + yuv420p + `faststart`, with a silent AAC track — a video with no audio
track at all gets treated as a GIF and re-encoded harder. No captions, no titles, no
overlay: every word on screen is one the app drew.

## The cut

Build → library → backdrops → shelf. The mechanic goes first because a bead falling and
knocking to a stop needs no caption, and the video is watched muted; the range goes last
because that is the reason to click through rather than scroll on.

The strand is six beads deep before the first frame. On an empty wire there is nothing
for a bead to stop against, which is the one thing worth showing.

The 9:16 cut is the app's own phone layout — under the 639px compact breakpoint, so it is
the island and the folded toolbar, not a cropped desktop. Its camera is dollied back,
because a 9:16 viewport crops the camera to about six world units and both arms of the
necklace otherwise leave the frame.

## How it is shot

Chrome over CDP, driven by `scripts/video/`. Real mouse events, so hover, the wire's
insert preview and every `:active` state are genuine; the pointer is drawn by the
injected runtime because nothing paints a cursor in a headless capture.

The trick is in `runtime.js`: only the *animation* clock is virtualised —
`performance.now` and `requestAnimationFrame`. Real timers, microtasks and IndexedDB are
untouched, so React, Vite and autosave behave normally. Each recorded frame then advances
the animation by exactly 1/60s however long the screenshot round trip took, which is what
makes the settle smooth instead of a sample of whatever the machine managed that second.

Three things bite, and all three are handled in the scripts:

- **Framer Motion hands opacity to the Web Animations API.** WAAPI plays against the
  document timeline, which the stepped clock cannot advance, so panels slide in perfectly
  and stay invisible. `delete Element.prototype.animate` fails the library's feature test
  and sends every value down its rAF path.
- **CSS transitions still run on the wall clock.** The recorder sets
  `Animation.setPlaybackRate` to the ratio the capture is actually achieving, so a 150ms
  hover fade stays 150ms in the finished video.
- **Vite serves edited modules under a `?t=` query.** A plain `import()` of the same path
  then builds a second, empty copy of every store. The runtime resolves modules by their
  loaded URL instead.

Targets are measured at record time, never hardcoded, and `d.require` hit-tests them:
a rect is reported for anything laid out, including a control scrolled under a panel, so
without the hit test a whole beat clicks through a card and records nothing.

## Regenerating

Needs the dev server on `:5173` and a Chrome with `--remote-debugging-port=9222`. The
recorder drives whatever projects are in that profile's IndexedDB.

```sh
bun run dev

node scripts/video/record.mjs wide /tmp/beads-frames/wide
node scripts/video/record.mjs tall /tmp/beads-frames/tall

scripts/video/marks.sh /tmp/beads-frames/wide   # frame numbers for the stills
POSTER=870 PLUM=1378 MIDNIGHT=1205 ASH=1258 SAGE=1311 \
  scripts/video/derive.sh /tmp/beads-frames/wide /tmp/beads-frames/tall docs
```

Recording is about six minutes a format at ~200ms per frame; the cost is the screenshot
round trip, and it buys frames that are exactly 1/60s apart.

`story.mjs` asserts its way through — bead counts, the pendant landing, the gallery
closing, the shelf opening. A take that drifts fails at the point it drifted rather than
producing twenty seconds of nothing happening.
