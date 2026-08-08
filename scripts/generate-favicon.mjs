// Generates public/favicon.svg: the Olive Faceted Round seen from the side,
// bore axis vertical so the hole is hidden. Geometry, facet count and lighting
// are ported from src/beads/geometry.ts and src/studio/lights.ts, then
// projected orthographically, so this is the bead the app actually renders.

const SPEC = { radius: 0.3, height: 0.3, hole: 0.045, chamfer: 0.03, steps: 10, facets: 18, bevel: 0.14 };

const VB = 32, CX = 16, CY = 16, R_PX = 15;
const S = R_PX / SPEC.radius;

// --- profile ---------------------------------------------------------------
// drilledProfile(), shell rows only: the bore wall is never visible from here.
function shellProfile() {
  const { radius, height, hole, chamfer, steps } = SPEC;
  const rolled = Math.min(chamfer, (radius - hole) * 0.45);
  const psiMax = Math.acos(Math.min(0.999, (hole + rolled) / radius));
  const yTop = height * Math.sin(psiMax);
  const c = Math.min(rolled, yTop * 0.8);
  const bore = yTop - c;

  const arc = (cx, cy, r, from, to, n) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });

  return [
    ...arc(hole + c, -bore, c, Math.PI, Math.PI * 1.5, 2),
    ...Array.from({ length: steps }, (_, i) => {
      const psi = -psiMax + (2 * psiMax * (i + 1)) / steps;
      return [radius * Math.cos(psi), height * Math.sin(psi)];
    }),
    ...arc(hole + c, bore, c, Math.PI / 2, Math.PI, 2).slice(1),
  ];
}

/** Outward normal of the surface of revolution, in the (r, y) profile plane. */
function profileNormals(rows) {
  return rows.map(([, ], i) => {
    const [pr, py] = rows[Math.max(0, i - 1)];
    const [nr, ny] = rows[Math.min(rows.length - 1, i + 1)];
    const dr = nr - pr, dy = ny - py;
    const len = Math.hypot(dr, dy) || 1;
    return [dy / len, -dr / len];
  });
}

// --- lighting --------------------------------------------------------------
const norm = ([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The studio rig, reduced to directions: key high and camera-left, the side
// strips either side of it, the weak warm bounce underneath, front card last.
const LIGHTS = [
  { dir: norm([-2.5, 6, 2.5]), diffuse: 0.62, spec: 1.0 },
  { dir: norm([-6, 1.5, 2.5]), diffuse: 0.2, spec: 0.45 },
  { dir: norm([6, 0.5, 2]), diffuse: 0.16, spec: 0.35 },
  { dir: norm([1.5, -6, 2]), diffuse: 0.08, spec: 0.0 },
  { dir: norm([-3, 3.5, 4.5]), diffuse: 0.12, spec: 0.6 },
];
const KEY = LIGHTS[0].dir;

// Ramp through the template's own swatch colours, shadow to blown highlight.
const RAMP = ['#22300a', '#3d520e', '#5c7714', '#7c9c22', '#a9ca42', '#c6de63', '#e2f39a', '#f8ffe0'];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
function ramp(t) {
  const x = Math.max(0, Math.min(0.9999, t)) * (RAMP.length - 1);
  const i = Math.floor(x), f = x - i;
  const a = hex(RAMP[i]), b = hex(RAMP[i + 1]);
  return toHex(a.map((v, k) => v + (b[k] - v) * f));
}

/**
 * 93% transmission is what this has to sell, so the model is deliberately not
 * plain Lambert: grazing angles are lifted where the shell turns away, and the
 * wall opposite the key glows from light crossing the body. The final window
 * stretches the result over the whole ramp — unstretched, every tone the bead
 * produces lands in the ramp's top half and it reads as a flat green disc.
 */
function shade(nr, ny, phi, sweep = 0) {
  const n = [nr * Math.sin(phi), ny, nr * Math.cos(phi)];
  let diffuse = 0, spec = 0;
  for (const light of LIGHTS) {
    diffuse += light.diffuse * Math.max(0, dot(n, light.dir));
    const h = norm([light.dir[0], light.dir[1], light.dir[2] + 1]);
    // A bevel is a rounded edge: it sweeps a few degrees of normal, so what it
    // shows is the brightest reflection anywhere in that sweep, not its middle.
    let best = 0;
    for (let s = -1; s <= 1; s++) {
      const a = phi + (sweep * s) / 2;
      const m = [nr * Math.sin(a), ny, nr * Math.cos(a)];
      best = Math.max(best, Math.pow(Math.max(0, dot(m, h)), 26));
    }
    spec += light.spec * best;
  }
  const fresnel = Math.pow(1 - Math.max(0, n[2]), 3.2);
  const through = Math.pow(Math.max(0, -dot(n, KEY)), 2);
  const t = 0.24 + diffuse * 0.62 + spec * 0.42 + fresnel * 0.26 + through * 0.18;
  return ramp((t - 0.31) / 0.6);
}

// --- projection ------------------------------------------------------------
const outlineRows = shellProfile();
// The rolled lip past each pole turns back down, so a strip drawn through it
// folds over itself. Strips get the monotonic outer surface; the lip survives
// in the silhouette, where it is what makes the poles read as drilled.
const rows = outlineRows.slice(2, outlineRows.length - 2);
const normals = profileNormals(rows);
const yTop = rows.at(-1)[1], yBot = rows[0][1];
const n2 = (v) => Math.round(v * 100) / 100;
const project = (r, y, phi) => [n2(CX + S * r * Math.sin(phi)), n2(CY - S * y)];

const step = (Math.PI * 2) / SPEC.facets;
const inset = (step / 2) * (1 - SPEC.bevel);
const parts = [];
const defs = [];

/** One strip of surface between two meridians, flat-shaded across its width. */
function strip(id, a0, a1, normalAt, sweep) {
  const stops = [];
  for (let i = 0; i < 6; i++) {
    // Profile rows run bottom-up but gradient offset 0 is the top, so walk
    // them in reverse: descending offsets get clamped and flatten the strip.
    const j = Math.round(((5 - i) * (rows.length - 1)) / 5);
    stops.push(
      `<stop offset="${n2((yTop - rows[j][1]) / (yTop - yBot))}" stop-color="${shade(normals[j][0], normals[j][1], normalAt, sweep)}"/>`
    );
  }
  defs.push(
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n2(CY - S * yTop)}" x2="0" y2="${n2(CY - S * yBot)}">${stops.join('')}</linearGradient>`
  );

  const up = rows.map(([r, y]) => project(r, y, a0));
  const down = [...rows].reverse().map(([r, y]) => project(r, y, a1));
  const d = `M${up[0][0]} ${up[0][1]}` + [...up.slice(1), ...down].map(([x, y]) => `L${x} ${y}`).join('') + 'Z';
  parts.push(`<path fill="url(#${id})" d="${d}"/>`);
}

for (let k = 0; k < SPEC.facets; k++) {
  const centre = k * step;
  // A flat facet is a single plane: it shows only if that plane faces camera.
  if (Math.cos(centre) > 0.001) strip(`f${k}`, centre - inset, centre + inset, centre, 0);
  const edge = centre + step / 2;
  if (Math.cos(edge) > 0.001) strip(`e${k}`, centre + inset, centre + step - inset, edge, step - 2 * inset);
}

// Backing silhouette: the strips meet at hairline seams, and without a body
// behind them those seams let the page through at small sizes.
const rim = [
  ...outlineRows.map(([r, y]) => project(r, y, -Math.PI / 2)),
  ...[...outlineRows].reverse().map(([r, y]) => project(r, y, Math.PI / 2)),
];
const outline = `M${rim[0][0]} ${rim[0][1]}` + rim.slice(1).map(([x, y]) => `L${x} ${y}`).join('') + 'Z';

const svg = `<!-- Generated by scripts/generate-favicon.mjs, not edited by hand. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB} ${VB}" width="${VB}" height="${VB}">
<defs>
${defs.join('\n')}
<linearGradient id="body" gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="0" y2="31">
<stop offset="0" stop-color="#c2da5e"/><stop offset="0.5" stop-color="#8faa2a"/><stop offset="1" stop-color="#40560f"/>
</linearGradient>
</defs>
<path fill="url(#body)" d="${outline}"/>
${parts.join('\n')}
</svg>
`;

await Bun.write(new URL('../public/favicon.svg', import.meta.url), svg);
console.log((svg.length / 1024).toFixed(1) + ' KB');
