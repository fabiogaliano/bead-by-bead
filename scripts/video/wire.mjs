/**
 * Finds the wire on screen, at record time, by walking the pointer across the
 * canvas and watching for the `copy` cursor its hit tube sets while a bead is
 * in hand.
 *
 * Measured rather than hardcoded because the wire moves with the window size,
 * the necklace length and the format — and a demo that clicks 40px beside the
 * wire produces twenty seconds of nothing happening.
 */

/** Buttons in the dock's bead row. The strand strip's beads look identical by
    markup, so this anchors to the one control in the dock that has a name. */
export const DOCK_BEADS =
  "[...document.querySelector('[aria-label=\"Open the bead gallery\"]').closest('div')" +
  ".querySelectorAll('button')].filter(b => b.querySelector('img'))";

const cursorIsCopy = (d) => d.run("return document.body.style.cursor === 'copy'");

/**
 * Scans left-to-right at one height and returns the first x that is over the
 * wire. Assumes something is already armed, or the tube reports `default`.
 */
export async function wireXAt(d, y, { from = 0.04, to = 0.6, step = 4 } = {}) {
  const { w } = d.format.css;
  for (let x = Math.round(w * from); x <= Math.round(w * to); x += step) {
    await d.cursorAt(x, y);
    await d.hold(1 / 60);
    if (await cursorIsCopy(d)) return x;
  }
  return null;
}

/**
 * A point high on the left arm — above wherever the stack has reached, so the
 * click lands on bare wire and appends rather than landing on a bead and
 * replacing it.
 */
export async function findDropPoint(d, { yFraction = 0.22 } = {}) {
  const { h } = d.format.css;
  for (const f of [yFraction, yFraction + 0.06, yFraction - 0.06, yFraction + 0.12]) {
    const y = Math.round(h * f);
    const x = await wireXAt(d, y);
    if (x !== null) return { x, y };
  }
  throw new Error('could not find the wire — is a bead armed?');
}
