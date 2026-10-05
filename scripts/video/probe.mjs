/**
 * Exploration rig. Not part of the render — it drives the same director without
 * writing frames, so the shot list can be worked out against the real app.
 *
 *   node scripts/video/probe.mjs [format]
 */
import { createDirector } from './director.mjs';

const d = await createDirector({ format: process.argv[2] ?? 'wide' });

console.log(
  'state:',
  await d.run(`
    const p = (await window.__director.live('/src/projects/store.ts')).useProjects.getState();
    const s = (await window.__director.live('/src/store/useStore.ts')).useStore.getState();
    return JSON.stringify({ ready: p.ready, view: p.view, projects: p.projects.map(x => x.name),
      left: s.leftBeads.length, armed: s.armed, active: s.activeBeadId, backdrop: s.backdropId });
  `)
);

console.log(
  '\nbuttons:',
  await d.run(`
    return JSON.stringify([...document.querySelectorAll('button')].map((b, i) => {
      const r = b.getBoundingClientRect();
      if (!r.width) return null;
      const img = b.querySelector('img');
      return { i, label: b.getAttribute('aria-label') || (img && img.alt) || b.textContent.trim().slice(0, 28),
               x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2),
               w: Math.round(r.width), h: Math.round(r.height) };
    }).filter(Boolean), null, 0);
  `)
);

console.log('\ncanvas:', await d.rect("document.querySelector('canvas')"));

await d.peek('/tmp/probe.png');
console.log('\n→ /tmp/probe.png');
await d.finish();
