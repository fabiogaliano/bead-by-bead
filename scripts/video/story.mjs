/**
 * The shot list.
 *
 * Every beat is driven through the real interface — a real pointer, real
 * clicks, the app's own physics and its own motion design. Nothing is faked in
 * post, and there is no text on screen the app did not draw itself.
 *
 * Order is chosen for a muted autoplaying feed: the mechanic first, because a
 * bead falling and knocking to a stop needs no caption; the range last, because
 * that is the reason to click through rather than scroll on.
 */
import { DOCK_BEADS, findDropPoint } from './wire.mjs';

/** The bench for the necklace built on camera. Five, so the dock needs no
    paging arrows and each bead stays a target worth aiming at. */
const PALETTE = ['gold-ring', 'white-seed', 'pearl-rice', 'peach-stone', 'moonstone'];
const PROJECT_NAME = 'Sunstone & Pearl';

/* Dock order is the library's, not the order written above: white seed, gold
   ring, sunstone, moonstone, pearl rice. */
const SEED = 0;
const RING = 1;
const SUNSTONE = 2;
const MOONSTONE = 3;
const PEARL = 4;

/** Laid in off camera, so the first bead that falls has something to land on.
    A bead stopping against the bead below it is the whole idea, and an empty
    wire is the one place it cannot be shown. */
const FOUNDATION = [SEED, RING, SUNSTONE, RING, SEED, RING];
/** The rest, dropped on camera and speeding up as it goes. */
const SEQUENCE = [MOONSTONE, RING, SEED, RING, PEARL, RING, SUNSTONE, RING, SEED];

const dockBead = (d, i) => d.require(`${DOCK_BEADS}[${i}]`, `dock bead ${i}`);
const byLabel = (d, label) =>
  d.require(`document.querySelector('[aria-label="${label}"]')`, label);

const disarm = (d) =>
  d.run(`
    const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
    s.disarm();
    s.selectBead(null);
  `);

const beadCount = (d) =>
  d.run(`
    const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
    return s.leftBeads.length;
  `);

export async function story(d) {
  // ------------------------------------------------------------------ setup
  d.pause();

  await d.run(`
    const p = (await window.__director.live('/src/projects/store.ts')).useProjects.getState();
    // Anything left by an earlier take, so the shelf at the end is the four
    // saved pieces plus the one just made and nothing else.
    for (const project of p.projects.filter(x => !/Claude/.test(x.name))) {
      await p.removeProject(project.id);
    }
    p.beginNewProject();
    await p.confirmNewProject(${JSON.stringify(PALETTE)});
  `);
  await d.hold(0.6);

  await d.run(`
    const ps = (await window.__director.live('/src/projects/store.ts')).useProjects;
    const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
    // A new project opens on black cord at its thinnest, which disappears
    // against the backdrop. The piece is being photographed, so it gets chain.
    s.setWireType('Silver');
    s.setWireThickness(0.016);
    const current = ps.getState().currentId;
    if (current) await ps.getState().renameProject(current, ${JSON.stringify(PROJECT_NAME)});
  `);
  await d.hold(0.8);

  /* A 9:16 viewport crops the camera horizontally to about six world units,
     and the necklace is wider than that — both arms leave the frame, and with
     them the bare wire there is to drop a bead onto. Dollying back is a real
     wheel over the canvas, the same zoom a thumb does. */
  if (d.formatName === 'tall') {
    await d.wheel(d.format.css.w / 2, d.format.css.h * 0.42, 600, { steps: 10, settle: 0.8 });
  }

  /* Which bead each dock slot holds. The dock is ordered by the library, not
     by the order the palette was written in, and `place` needs to know what is
     already in hand: clicking the bead that is already loaded puts it *down*
     again, which costs a placement and is invisible until the strand comes up
     one bead short. */
  const dockIds = JSON.parse(
    await d.run(`
      const lib = await window.__director.live('/src/beads/library.ts');
      const key = Object.keys(lib).find(k => Array.isArray(lib[k]));
      const byName = new Map((lib[key] || []).map(b => [b.name, b.id]));
      return JSON.stringify(${DOCK_BEADS}.map(b => byName.get(b.querySelector('img').alt)));
    `)
  );
  console.log('  dock:', dockIds.join(', '));

  // Arming makes the wire's hit tube answer, which is how it gets traced. High
  // on the arm, so a click lands on bare wire and appends rather than landing
  // on the stack and replacing.
  const traceBead = await dockBead(d, PEARL);
  await d.cursorAt(traceBead.x, traceBead.y);
  await d.click({ settle: 0.1 });
  const drop = await findDropPoint(d, { yFraction: 0.14 });
  console.log(`  wire at ${drop.x},${drop.y}`);

  /** Pick bead `i` up from the dock if it is not already in hand, then drop it. */
  const place = async (i, { travel = 0.34, settle = 0.4 } = {}) => {
    const inHand = await d.run(`
      const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
      return s.armed && s.activeBeadId === ${JSON.stringify(dockIds[i])};
    `);
    if (!inHand) {
      const bead = await dockBead(d, i);
      await d.moveTo(bead.x, bead.y, travel);
      await d.click({ settle: 0.08 });
    }
    await d.moveTo(drop.x, drop.y, travel);
    await d.click({ settle });
  };

  for (const i of FOUNDATION) await place(i, { travel: 0.05, settle: 0.12 });
  await disarm(d);
  await d.hold(0.4);

  const before = await beadCount(d);
  if (before !== FOUNDATION.length) {
    throw new Error(`foundation: expected ${FOUNDATION.length} beads a side, got ${before}`);
  }

  await d.cursorAt(drop.x - 120, drop.y + 210);
  await d.cursorShow(true);
  await d.hold(0.3);

  d.resume();

  // ---------------------------------- A. it falls, and stops against the last
  await d.hold(0.3);
  await place(SUNSTONE, { travel: 0.42, settle: 1.15 });

  // ------------------------------------------- B. and mirror lays the twin
  await place(PEARL, { travel: 0.36, settle: 0.8 });

  // ------------------------------------------------- C. the rest, at a clip
  for (const [n, i] of SEQUENCE.entries()) {
    const pace = Math.max(0.1, 0.26 - n * 0.018);
    await place(i, { travel: pace, settle: pace });
  }

  const after = await beadCount(d);
  const expected = FOUNDATION.length + 2 + SEQUENCE.length;
  if (after !== expected) {
    throw new Error(`build: expected ${expected} beads a side, got ${after} — a click missed the wire`);
  }

  // The pendant: the one slot mirror mode leaves alone.
  const focal = await dockBead(d, MOONSTONE);
  await d.moveTo(focal.x, focal.y, 0.26);
  await d.click({ settle: 0.08 });

  /* By now the strand is long enough to overflow the strip, and the strip has
     scrolled — far enough that the pendant slot sits under the settings panel.
     The app's own answer to that is the recentre mark, which turns into a
     "Recentre" pill exactly when the centre has drifted out of view.

     Measured only after arming, too: picking a bead up opens a ghost slot in
     the row and shifts every bead along it. */
  const PENDANT = "document.querySelector('[aria-label=\"Add a pendant\"]')";
  if (!(await d.hittable(PENDANT))) {
    const recentre = await d.require(
      "document.querySelector('[aria-label=\"Centre the pendant\"]')",
      'recentre mark'
    );
    await d.moveTo(recentre.x, recentre.y, 0.3);
    await d.click({ settle: 0.45 });
    if (!(await d.until(`(() => { const el = ${PENDANT}; if (!el) return false;
      const r = el.getBoundingClientRect();
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!t && (t === el || el.contains(t)); })()`, 1.5))) {
      throw new Error('the strip never brought the pendant slot back into reach');
    }
  }

  const centre = await d.require(PENDANT, 'pendant slot');
  await d.moveTo(centre.x, centre.y, 0.28);
  await d.click({ settle: 1.2 });

  if (!(await d.run(`
    const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
    return !!s.centerBead;
  `))) {
    throw new Error('the pendant never landed');
  }

  await disarm(d);
  await d.hold(0.7);

  // --------------------------------------------- D. twenty-two, five finishes
  const plus = await byLabel(d, 'Open the bead gallery');
  await d.moveTo(plus.x, plus.y, 0.4);
  await d.click({ settle: 0.8 });
  await d.hold(1.3);

  // The header's own close, not the full-bleed scrim behind the sheet — both
  // carry the same label, and the scrim's centre is under the sheet.
  const closeGallery = await d.require(
    "document.querySelector('[role=\"dialog\"] [aria-label=\"Close the bead gallery\"]')",
    'gallery close'
  );
  await d.moveTo(closeGallery.x, closeGallery.y, 0.35);
  await d.click({ settle: 0.6 });
  if (await d.run("return !!document.querySelector('[role=\"dialog\"]')")) {
    throw new Error('the bead gallery did not close');
  }

  // ------------------------------------------------ E. one strand, four moods
  // On a phone the panel starts folded away against the edge.
  const tab = await d.rect("document.querySelector('[aria-label=\"Show settings\"]')");
  if (tab) {
    await d.moveTo(tab.x, tab.y, 0.4);
    await d.click({ settle: 0.55 });
  }

  /* The swatches sit at the bottom of a panel that caps its own height, so on a
     short window they have to be scrolled to before they can be aimed at.
     Their rects read fine either way — which is how an earlier take clicked
     straight through the card and recorded four seconds of nothing. */
  const MIDNIGHT = 'document.querySelector(\'[aria-label="Midnight"]\')';
  if (!(await d.hittable(MIDNIGHT))) {
    const panel = await byLabel(d, 'Hide settings');
    await d.moveTo(panel.x - 60, panel.y + 180, 0.4);
    await d.wheel(panel.x - 60, panel.y + 180, 260);
  }

  for (const [n, name] of ['Midnight', 'Ash', 'Sage', 'Plum'].entries()) {
    const swatch = await byLabel(d, name);
    await d.moveTo(swatch.x, swatch.y, n === 0 ? 0.4 : 0.2);
    await d.click({ settle: 0.62 });
  }
  await d.hold(0.35);

  // ----------------------------------------------- F. everything on the shelf
  /* On a wide window the necklace's own name is the way back and carries no
     label, because the name is the label. On a phone the whole toolbar folds
     into a burger, and the way back is an item inside it. */
  const named = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(PROJECT_NAME)})`;
  if (await d.rect(named)) {
    const shelf = await d.require(named, 'shelf button');
    await d.moveTo(shelf.x, shelf.y, 0.45);
    await d.click({ settle: 0.9 });
  } else {
    const menu = await byLabel(d, 'Menu');
    await d.moveTo(menu.x, menu.y, 0.45);
    await d.click({ settle: 0.5 });
    const all = await d.require(
      "[...document.querySelectorAll('button')].find(b => /^All necklaces/.test(b.textContent.trim()))",
      'all necklaces'
    );
    await d.moveTo(all.x, all.y, 0.3);
    await d.click({ settle: 0.9 });
  }

  if (
    (await d.projects('p.getState().view')) !== 'gallery' &&
    !(await d.run("return !!document.querySelector('h1')"))
  ) {
    throw new Error('the shelf never opened');
  }
  await d.cursorShow(false);
  await d.hold(1.5);
}
