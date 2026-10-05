/**
 * Injected before the app loads, for recording the demo video.
 *
 * Two jobs, and the split between them is the whole trick:
 *
 * 1. It virtualises the *animation* clock only — `performance.now` and
 *    `requestAnimationFrame`. Real timers, microtasks and IndexedDB are left
 *    alone, so React, Vite and autosave behave exactly as they always do. Each
 *    recorded frame then advances the animation by exactly 1/60s no matter how
 *    long the screenshot round trip actually took, which is what makes the
 *    bead-drop settle come out smooth instead of sampling whatever the machine
 *    managed that second.
 *
 * 2. It draws a pointer. CDP dispatches real mouse events, so hover, the wire's
 *    insert preview and every :active state are genuine — but nothing in a
 *    headless capture paints a cursor, so the video would show effects with no
 *    visible cause. This draws the cause.
 */
(() => {
  if (window.__director) return;

  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  const realCancel = window.cancelAnimationFrame.bind(window);

  /*
   * Framer Motion hands opacity to the Web Animations API when it can, and a
   * WAAPI animation is played by the compositor against the document timeline —
   * a clock this file has no way to advance. The result is a panel that slides
   * in perfectly (transform, driven by rAF) and stays invisible forever
   * (opacity, waiting on a clock that is not ticking).
   *
   * Taking `animate` off the prototype makes the library's own feature test
   * fail, so every value goes down its rAF path instead. Nothing else in the
   * app calls it.
   */
  delete Element.prototype.animate;

  let stepped = false;
  let vt = realNow();
  let nextId = 1;
  let queue = new Map();

  performance.now = () => (stepped ? vt : realNow());

  window.requestAnimationFrame = (cb) => {
    if (!stepped) return realRaf(cb);
    const id = nextId++;
    queue.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (queue.delete(id)) return;
    realCancel(id);
  };

  /* Minimum-jerk: what a hand actually does between two points. A linear tween
     reads as a machine moving the mouse, which is the one thing that makes a
     screen recording look staged. */
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  let cursor = null;
  let ripple = null;
  const state = { x: -100, y: -100, tween: null, press: 0, ripples: [] };

  function mount() {
    if (cursor || !document.body) return;

    const layer = document.createElement('div');
    layer.id = '__director-layer';
    layer.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:none;contain:strict';

    ripple = document.createElement('div');
    ripple.style.cssText = 'position:absolute;inset:0';

    cursor = document.createElement('div');
    cursor.style.cssText =
      'position:absolute;top:0;left:0;width:26px;height:26px;will-change:transform;opacity:0';
    /* The macOS arrow, drawn rather than screenshotted so it stays crisp at any
       output scale. The dark outline is what keeps it readable over both a pale
       backdrop and a black one. */
    cursor.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" ' +
      'style="filter:drop-shadow(0 2px 5px rgba(0,0,0,.55))">' +
      '<path d="M6 3.2 L6 20.2 L10.4 16.2 L13.2 22.6 L16.4 21.2 L13.6 15 L19.4 14.6 Z" ' +
      'fill="#fff" stroke="rgba(0,0,0,.65)" stroke-width="1.1" stroke-linejoin="round"/>' +
      '</svg>';

    layer.append(ripple, cursor);
    document.body.append(layer);
    paint();
  }

  function paint() {
    if (!cursor) return;
    const squeeze = 1 - 0.18 * state.press;
    cursor.style.transform =
      `translate3d(${state.x}px, ${state.y}px, 0) scale(${squeeze})`;
  }

  function advance(dt) {
    const tween = state.tween;
    if (tween) {
      tween.elapsed += dt;
      const t = Math.min(1, tween.elapsed / tween.duration);
      const k = ease(t);
      state.x = tween.fromX + (tween.toX - tween.fromX) * k;
      state.y = tween.fromY + (tween.toY - tween.fromY) * k;
      if (t >= 1) state.tween = null;
    }

    /* The squeeze is quick on the way down and slower coming back, the way a
       button under a real click does it. */
    if (state.pressing) state.press = Math.min(1, state.press + dt / 60);
    else state.press = Math.max(0, state.press - dt / 110);

    for (const r of state.ripples) {
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      const size = 8 + 34 * ease(t);
      r.el.style.width = r.el.style.height = `${size}px`;
      r.el.style.transform = `translate3d(${r.x - size / 2}px, ${r.y - size / 2}px, 0)`;
      r.el.style.opacity = `${(1 - t) * 0.5}`;
      if (t >= 1) r.el.remove();
    }
    state.ripples = state.ripples.filter((r) => r.elapsed < r.duration);

    paint();
  }

  window.__director = {
    /** Hand the animation clock over to `step`. */
    beginStepping() {
      if (stepped) return;
      vt = realNow();
      stepped = true;
    },

    /** One recorded frame: advance the clock, then run everything waiting on it. */
    step(dt = 1000 / 60) {
      vt += dt;
      advance(dt);
      const due = queue;
      queue = new Map();
      for (const cb of due.values()) {
        try {
          cb(vt);
        } catch (error) {
          console.error('[director] rAF callback threw', error);
        }
      }
      return { vt, pending: queue.size };
    },

    mount,

    cursorAt(x, y) {
      mount();
      state.tween = null;
      state.x = x;
      state.y = y;
      paint();
    },

    /** Glide to a point over `ms` of *video* time. */
    cursorTo(x, y, ms = 500) {
      mount();
      state.tween = { fromX: state.x, fromY: state.y, toX: x, toY: y, elapsed: 0, duration: ms };
    },

    cursorShow(visible = true) {
      mount();
      cursor.style.opacity = visible ? '1' : '0';
    },

    cursorPress(down) {
      mount();
      state.pressing = down;
      if (!down) return;
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;top:0;left:0;border-radius:9999px;background:#fff;opacity:.5';
      ripple.append(el);
      state.ripples.push({ el, x: state.x, y: state.y, elapsed: 0, duration: 420 });
    },

    cursorPos: () => ({ x: state.x, y: state.y }),

    /** Same module instance the app is using, `?t=` HMR suffix and all. */
    async live(path) {
      const url = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((n) => n.includes(path))
        .sort((a, b) => b.length - a.length)[0];
      return import(url ?? path);
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
