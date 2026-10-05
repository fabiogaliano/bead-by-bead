/**
 * The recording rig: advances one frame, keeps a real pointer in step with the
 * drawn one, and writes a picture.
 *
 * Nothing here knows what the video contains — the shot list is `story.mjs`.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cdp, sleep } from './cdp.mjs';
import { FORMATS } from './formats.mjs';

const FPS = 60;
const DT = 1000 / FPS;

export async function createDirector({ format: formatName = 'wide', outDir = null } = {}) {
  const format = FORMATS[formatName];
  if (!format) throw new Error(`unknown format ${formatName}`);

  const cdp = await Cdp.attach('localhost:5173');
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Animation.enable');

  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type !== 'error') return;
    console.log('  [page error]', args.map((a) => a.value ?? a.description).join(' '));
  });
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    console.log('  [page threw]', exceptionDetails.exception?.description ?? exceptionDetails.text);
  });

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: format.css.w,
    height: format.css.h,
    deviceScaleFactor: format.dpr,
    mobile: format.mobile ?? false,
    screenWidth: format.css.w,
    screenHeight: format.css.h,
  });

  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: readFileSync(new URL('./runtime.js', import.meta.url), 'utf8'),
  });

  /* A clean load, not an HMR patch: after an edit Vite serves modules under a
     `?t=` query, so a plain `import()` of the same path builds a second, empty
     copy of every store. Reloading also puts the runtime in place before a
     single frame of the app has run. */
  await cdp.send('Page.reload');
  await sleep(2600);

  /* Everything up to here ran on the real clock, so the app is warm: shaders
     compiled, thumbnails rendered, projects read. From this point the clock
     belongs to `tick`. */
  await cdp.eval('window.__director.beginStepping()');

  if (outDir) {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
  }

  let frame = 0;
  let realElapsed = 0;
  let recording = Boolean(outDir);
  const pointer = { x: format.css.w / 2, y: format.css.h / 2, down: false };

  async function tick() {
    const started = Date.now();

    const pos = await cdp.eval(
      `(() => { window.__director.step(${DT}); const p = window.__director.cursorPos();` +
        ' return p.x + "," + p.y; })()'
    );
    const [x, y] = pos.split(',').map(Number);

    if (Math.abs(x - pointer.x) > 0.01 || Math.abs(y - pointer.y) > 0.01) {
      pointer.x = x;
      pointer.y = y;
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x,
        y,
        button: pointer.down ? 'left' : 'none',
        buttons: pointer.down ? 1 : 0,
      });
    }

    /* Only recorded frames get numbers. Counting through the setup would leave
       holes in the sequence, and ffmpeg's image demuxer stops at the first one. */
    if (recording) {
      const shot = await cdp.screenshot(format.frame);
      writeFileSync(join(outDir, `${String(frame).padStart(5, '0')}.${format.ext}`), shot);
      frame += 1;
    }
    realElapsed += Date.now() - started;

    /* CSS transitions run on the wall clock, which the virtual one has long
       since left behind. Slowing the compositor to the ratio the capture is
       actually achieving keeps a 150ms hover fade 150ms long in the video. */
    if (recording && frame % 30 === 0) {
      await cdp.send('Animation.setPlaybackRate', {
        playbackRate: Math.max(0.02, Math.min(1, DT / (realElapsed / frame))),
      });
    }
    if (recording && frame % 180 === 0) {
      process.stdout.write(
        `    ${frame}f · ${(frame / FPS).toFixed(1)}s · ${(realElapsed / frame).toFixed(0)}ms/f\n`
      );
    }
  }

  const d = {
    cdp,
    format,
    formatName,
    fps: FPS,
    get frame() {
      return frame;
    },
    get seconds() {
      return frame / FPS;
    },

    /** Stop writing files but keep stepping — for setup before the first shot. */
    pause() {
      recording = false;
    },
    resume() {
      recording = Boolean(outDir);
      // Setup time must not count towards the ms/frame the CSS playback rate
      // is derived from.
      realElapsed = 0;
    },

    run: (js) => cdp.eval(`(async () => { ${js} })()`),

    /** The app's own store singletons, `?t=` suffix and all. */
    store: (js) =>
      cdp.eval(
        '(async () => { const s = (await window.__director.live("/src/store/useStore.ts")).useStore;' +
          ` return (${js}); })()`
      ),
    projects: (js) =>
      cdp.eval(
        '(async () => { const p = (await window.__director.live("/src/projects/store.ts")).useProjects;' +
          ` return (${js}); })()`
      ),

    async hold(seconds) {
      const n = Math.round(seconds * FPS);
      for (let i = 0; i < n; i += 1) await tick();
    },

    /** Step until `js` is truthy, or give up. Returns whether it landed. */
    async until(js, maxSeconds = 4) {
      const n = Math.round(maxSeconds * FPS);
      for (let i = 0; i < n; i += 1) {
        await tick();
        if (await cdp.eval(`(async () => { try { return !!(${js}); } catch { return false; } })()`)) {
          return true;
        }
      }
      return false;
    },

    /* Zero-area counts as absent. The toolbar keeps its wide-window controls in
       the tree and hides them with `display:none` at phone widths, and those
       still report a rect — a 0x0 one at the origin, which reads as a perfectly
       good target sitting in the top-left corner. */
    rect: (selector) =>
      cdp.eval(
        `(() => { const el = ${selector}; if (!el) return null;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return null;
          return { x: r.x + r.width / 2, y: r.y + r.height / 2,
                   left: r.x, top: r.y, w: r.width, h: r.height }; })()`
      ),

    async moveTo(x, y, seconds = 0.5) {
      await cdp.eval(`window.__director.cursorTo(${x}, ${y}, ${seconds * 1000})`);
      await d.hold(seconds);
    },

    async cursorAt(x, y) {
      await cdp.eval(`window.__director.cursorAt(${x}, ${y})`);
      pointer.x = x;
      pointer.y = y;
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    },

    cursorShow: (visible = true) => cdp.eval(`window.__director.cursorShow(${visible})`),

    async click({ settle = 0.2, hold = 0.07 } = {}) {
      const { x, y } = pointer;
      await cdp.eval('window.__director.cursorPress(true)');
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1,
      });
      pointer.down = true;
      await d.hold(hold);

      await cdp.eval('window.__director.cursorPress(false)');
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1,
      });
      pointer.down = false;
      await d.hold(settle);
    },

    async clickAt(x, y, { travel = 0.45, settle = 0.2 } = {}) {
      await d.moveTo(x, y, travel);
      await d.click({ settle });
    },

    /** A real wheel over a point, so panels scroll the way they do in use. */
    async wheel(x, y, deltaY, { steps = 6, settle = 0.25 } = {}) {
      for (let i = 0; i < steps; i += 1) {
        await cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseWheel', x, y, deltaX: 0, deltaY: deltaY / steps,
        });
        await d.hold(0.04);
      }
      await d.hold(settle);
    },

    /**
     * Loud by design: a missing target means the shot recorded nothing.
     *
     * `hittable` also checks that the element is what a click at its centre
     * would actually reach. A rect is reported for anything laid out, including
     * things scrolled under a panel — which is how a whole beat can click
     * through a card and record twenty frames of nothing happening.
     */
    async require(selector, what, { hittable = true } = {}) {
      const box = await d.rect(selector);
      if (!box) throw new Error(`${what}: not found (${selector})`);
      if (!hittable) return box;

      const blocker = await cdp.eval(
        `(() => { const el = ${selector}; const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!top) return 'nothing (off screen)';
          if (top === el || el.contains(top) || top.contains(el)) return null;
          return top.tagName + '[' + (top.getAttribute('aria-label') || top.className || '').slice(0, 48) + ']';
        })()`
      );
      if (blocker) throw new Error(`${what}: covered by ${blocker} at ${box.x},${box.y}`);
      return box;
    },

    /** Is a click at this element's centre going to reach it? */
    hittable: (selector) =>
      cdp.eval(
        `(() => { const el = ${selector}; if (!el) return false;
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !!top && (top === el || el.contains(top)); })()`
      ),

    /** Screenshot outside the frame sequence, for checking a setup. */
    async peek(file) {
      writeFileSync(file, await cdp.screenshot(format.frame));
      return file;
    },

    async finish() {
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
      cdp.close();
      return { frames: frame, seconds: frame / FPS };
    },
  };

  return d;
}
