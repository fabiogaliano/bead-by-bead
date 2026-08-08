# Bead finish taxonomy — from the asset sheets

Derived from the Jewelry Asset Sheets (pages 1, 3, 4, 5 + the two "unique
components" sheets). 17 unique components. This is the spec the material pass
is designed against, and the sheet whoever authors the `BUILTIN_BEADS` entries
should work from.

## Substrate: molded acrylic wearing a finish

The sheets label materials by *appearance* — "Glass", "Natural Stone",
"Imitation Pearl". The physical substrate is almost all **molded acrylic**,
finished to imitate those materials. This is normal for craft beads: "crystal"
bicones, "glass" seed beads, pearl lacquer over a plastic core, gold plating
over plastic.

That changes the rendering meaningfully, in four ways:

**Molded facets cannot hold a sharp edge.** Injection molding leaves a visible
radius on every facet edge — on the order of 0.1 mm on a 6 mm bead, which is
plainly visible. Cut glass and leaded crystal are sharp. This is the single
strongest tell separating plastic from glass on a faceted bead, and it is
geometry, not shading: `bicone` and `facetedSphere` must bevel every facet
edge. Conveniently that also fixes realism generally — a perfectly sharp edge
catches no light, so the bevel is what produces the sparkle line.

**Acrylic has no fire.** Leaded crystal disperses light into visible colour
fringing; PMMA barely does. So `dispersion` stays at 0 for the bicone and the
faceted round. Chasing crystal sparkle on these would push them away from what
they are.

**Opaque plastic is not opaque.** Milk glass is dead flat; opaque acrylic
bleeds light at thin edges and around the bore. That creamy quality is most of
what distinguishes a plastic bead from a ceramic one, and it wants cheap
wrap-lighting SSS — not `transmission`, which costs a full scene render pass
for an effect invisible at bead scale.

**Plated plastic is never crisp.** Metallized acrylic reflects softer than
polished brass and shows the mold seam. Higher roughness, lower
`envMapIntensity` than real metal.

`ior: 1.49` (PMMA) throughout rather than 1.52 (glass). Small, but it is the
Fresnel rim, and at bead scale the rim is most of what you see.

## Finish families

Replaces `BeadFinish = 'gold' | 'glass' | 'stone'`.

### 1. `acrylic-transparent`
Green seed, amber bicone, amber cube, olive faceted round.

`ior: 1.49`, `roughness: 0.06–0.12`, `transmission: 0.85–1.0`,
`dispersion: 0`, `clearcoat: 0`, attenuation scaled with bead size.
Transmission is justified here — these are genuinely see-through.

### 2. `acrylic-opaque` — the "plastic feel" family
White petal, white seed, yellow petal, dark brown centre.

`transmission: 0`, wrap-SSS instead. `roughness: 0.12–0.20`,
`clearcoat: 0` (the gloss is base specular, not a coat), `ior: 1.49`,
`envMapIntensity: 1.0`.

The current library gets this wrong: `white-seed` ("Milk Glass Seed") and
`cream-seed` carry `transmission: 0.32`/`0.3`, but the reference lists both as
**Opaque**. Transmission plus the default `clearcoat ?? 0.5` is most of the wet
look being complained about.

Dark brown is the useful stress test — a dark opaque bead is almost entirely
specular, so it exposes any rig problem immediately.

### 3. `pearl-coated`
Rice/oval, barrel/rondelle.

Plastic core plus a genuinely applied pearlescent lacquer, so here the
clearcoat is real rather than a fudge. `iridescence: 0.3–0.5`,
`iridescenceIOR: 1.35`, `iridescenceThicknessRange: [100, 400]`, `sheen: 0.5`
warm-tinted, `clearcoat: 0.6`, `roughness: 0.25`. The sheet asks for "natural
surface undulation" — low-frequency normal detail, not colour variation.

### 4. `metallized`
Round spacer, 2 mm gold seed, lobster clasp, crimp/end connector.

`metalness: 1`, `roughness: 0.18–0.30`, `envMapIntensity: ~1.1`. The 2 mm seed
reads visibly softer than the polished spacer on the sheet, so it sits at the
rough end with `anisotropy` along the bore.

`GOLD` is hardcoded at `materials.ts:16` and `getBailMaterial()` returns gold
unconditionally; the metal path needs parameterising regardless.

### 5. `imitation-stone` — three components, three *different* optical effects

Marbled/printed acrylic under a gloss coat. The coat is real, so `clearcoat`
is justified here too. Each bead's entire appeal is a view-dependent effect,
and none of them is a roughness problem:

All three are built, driven by `stone.optic` on the template:

| Bead | Effect | Mechanism |
|---|---|---|
| Labradorite | labradorescence — blue flash appearing/vanishing with angle | `iridescence` masked to thresholded lamellae; R of the map is the mask, G varies film thickness so neighbouring sheets flash different hues. `iridescenceIOR: 1.8` puts it in blue. |
| Tiger eye | chatoyancy — cat's-eye band sliding across the surface | `anisotropyMap`: RG a constant fibre direction, B a strength varying along heavily stretched noise. The band is never drawn — an anisotropic highlight perpendicular to the fibres *is* a cat's eye, so it forms and slides on its own. |
| Sunstone | aventurescence — copper flecks glinting individually | Flecks stamped into a normal map at random tilts, plus a `metalnessMap` making them metal against a dielectric matrix. The tilt decides which few are aimed at a light from any given angle, so they fire one at a time. |

`peach-stone` previously faked sunstone with static bright specks painted into
the colour map. Aventurescence is entirely view-dependent, so painted dots can
never twinkle; they are now real tilted normals.

Two constraints found while building these, both easy to trip over again:

- **`bumpMap` and `normalMap` are mutually exclusive.** three's
  `normal_fragment_maps` picks one branch (`#elif defined( USE_BUMPMAP )`), so
  binding a normal map makes the bump map dead code. Sunstone therefore bakes
  its surface relief into the normal map via `heightToNormal` rather than
  keeping both.
- **`metalness` multiplies `metalnessMap`.** It has to sit at 1 for a
  metalness map to do anything, which is safe here only because the map is
  black everywhere except the flecks.

## Scale — decided: compressed, not true-to-scale

The sheets span Ø1.5 mm (white seed) to Ø10 mm (labradorite): a **6.7:1**
spread. The current library spans 0.185–0.325 radius, a **1.8:1** spread.

True scale is unusable — a 1.5 mm seed bead next to a 10 mm focal is a handful
of pixels, unpickable on the wire and invisible in the palette. Flat scale
throws away the big-focal-against-tiny-seeds drama that is the whole look of
these strands. So: **compress with a power curve**, preserving ordering and
relative reads while lifting the smallest beads to a usable size.

    displayDiameter(mm) = 0.1712 * mm^0.7      // anchored so 6 mm -> 0.60 units

| Real | Display Ø | Display radius |
|---|---|---|
| 1.5 mm | 0.227 | 0.114 |
| 2.0 mm | 0.278 | 0.139 |
| 3.5 mm | 0.412 | 0.206 |
| 4.0 mm | 0.452 | 0.226 |
| 6.0 mm | 0.600 | 0.300 |
| 9.0 mm | 0.797 | 0.398 |
| 12.0 mm | 0.975 | 0.487 |

Range 3.5:1 — between today's 1.8:1 and reality's 6.7:1. The 6 mm anchor lands
exactly on the current focal radius of 0.300, so existing focals need no change
and only the seeds shrink.

Available as `mmDiameter(mm)` / `mmRadius(mm)` in `library.ts`. Author new beads
through them rather than typing units directly.

**One bore for the library: `BORE = 0.045`.** Beads are not really drilled alike
— the sheets run 0.6–1.6 mm — but a maker picks thread that fits the tightest
bead on the strand, so the smallest bore is the one that matters and every
larger bead just carries more wall. That single value lands right across the
whole range: 0.39 of radius on a 1.5 mm seed against a real 0.40, and 0.11 on a
9 mm focal against a real 0.11. Holding `hole` constant while the body scales
(`scaleSpec`) was already correct and is unchanged.

Applied to the built-ins. Green seed, white seed, gold rondelle, sunstone and
faceted quartz are sized from their sheet entries; moonstone is not on the
sheets and was sized at 8 mm, inside the sheets' focal range. Gold double, tube,
ring and heart have no sheet counterpart and keep their eye-tuned bodies —
they only moved to the shared bore.

## Geometry builders

Already covered by `BeadGeometrySpec`:

- spheres, rondelles, seed cylinders → `rondelle`
- **rice / oval / capsule → `rondelle` with `height > radius`.** `drilledProfile`
  already traces an ellipse (`x = radius·cos ψ`, `y = height·sin ψ`), so prolate
  shapes need no new code.
- amber rounded cube → `barrel` with a heavy chamfer
- crimp / end connector → `barrel` + existing `ring`, composite

Built:

- **`bicone`** — done. `{ kind: 'bicone', radius, height, hole, facets?, bevel? }`.
- **`teardrop` / petal** — done. `{ kind: 'teardrop', radius, height, hole, taper? }`,
  where `taper` is the radius given up by the narrow end.
- **faceted surfaces** — done, as `facets` + `bevel` on `rondelle` and `bicone`
  rather than a separate builder. `facetedLathe` places every ring vertex on the
  profile circle, so a two-vertex run is a flat chord (a facet) and a many-vertex
  run follows the circle (a rounded edge); the two own separate vertices at the
  seam so normals stay independent. Replaces the old `faceted: true` +
  `flatShading` hack, which gave uneven facets and razor edges.

Still needed:

- **`clasp`** — the lobster clasp is not a lathe and not worth modelling
  procedurally. Author as glTF and load it.

## Lighting — retuned against renders

Three things were learned by actually looking, and all three are easy to get
wrong again:

- **Panel size and key-to-fill ratio are separate controls.** Size decides
  whether a highlight is a soft gradient or a white dot; the ratio decides
  whether the bead has form at all. The first pass fixed the highlights by
  flattening the rig to roughly 2:1 and erased the form. It now sits near 4:1
  with the panels still oversized.
- **A pale bead is the case that proves it.** Albedo near 0.95 means diffuse
  dominates and the 4% dielectric specular cannot compete, so white beads have
  nothing to shade with but the direction light arrives from. They flatten long
  before anything else does, and they clip long after — measured at 58% peak
  brightness while looking blown.
- **Translucency trades form for glow one-for-one.** Light from behind does not
  vary with the surface facing the viewer. Past ~0.2 a pale bead stops being a
  sphere. Library values sit at 0.05–0.15.

Exposure is 0.85 in both `Scene.tsx` and `thumbnails.ts` — these must stay
equal or previews grade differently from the live bead.

## Lighting

The sheet renders are bright, soft and low-contrast on near-white. The current
rig is the opposite: `STUDIO_BACKGROUND = '#39342c'`, hard boxes against a dark
surround, tuned so gold reads as gold. That rig flatters metal and will make
pale opaque beads go muddy.

The `envMapIntensity` boosts (1.9 / 1.5 / 1.1) exist to compensate for the dark
surround, so they come down as part of the same change rather than separately.

`Scene.tsx` also adds an ambient plus two directional lights on top of a full
Lightformer environment — double-counted light, which raises the specular floor
and flattens the form.

## Inventory

All 17 sheet components are authored except the lobster clasp, which needs
glTF. Beads carrying no sheet counterpart (moonstone, gold double/tube/ring/
heart, faceted quartz) predate the sheets and keep their eye-tuned bodies.

| Sheet component | Bead id | Family |
|---|---|---|
| Green translucent seed | `green-seed` | acrylic-transparent |
| White opaque seed | `white-seed` | acrylic-opaque |
| White opaque petal | `white-petal` | acrylic-opaque |
| Gold round spacer | `gold-rondelle` | metallized |
| Gold seed / doughnut | `gold-seed` | metallized |
| Amber faceted bicone | `amber-bicone` | acrylic-transparent |
| Amber translucent cube | `amber-cube` | acrylic-transparent |
| Faceted olive green | `olive-faceted` | acrylic-transparent |
| Pearl rice / oval | `pearl-rice` | pearl-coated |
| Pearl barrel / rondelle | `pearl-barrel` | pearl-coated |
| Labradorite focal | `labradorite` | imitation-stone (labradorescence) |
| Tiger eye | `tiger-eye` | imitation-stone (chatoyancy) |
| Sunstone | `peach-stone` | imitation-stone (aventurescence) |
| Yellow petal | `yellow-petal` | acrylic-opaque |
| Dark brown centre | `brown-centre` | acrylic-opaque |
| Crimp / end connector | `gold-endcap` | metallized (loop not modelled) |
| Lobster clasp | — | not built; needs glTF |

`teardrop` note: `radius` is the nominal lathe radius, not the achieved one.
The taper moves the widest point off the equator, so it has to be set above the
target width — `yellow-petal` uses 0.354 to land 0.300.

## Per-instance variation

Beads share one cached geometry and one cached material per template, so
identical copies sat in a row down the strand. `instanceVariation` in
`Bead.tsx` gives each instance a roll about the hole axis and a sub-2% scale
jitter, hashed from its instance id so it is stable rather than reshuffling
every frame.

The roll is the part that matters, and it is free: the hole axis is the axis of
symmetry, so turning a bead about it cannot change where it sits or how wide it
is — but it stops facets, veining and tooling marks from lining up. Charms are
excluded, since a charm hangs facing forward and is not symmetric about its bail.

## Not doing: the lobster clasp

Listed as "needs glTF" for several passes, but there are two reasons it should
not be a bead at all:

- `getBeadGeometry` is synchronous and `findBead` runs inside the render loop,
  so glTF loading would mean making the registry async — a real restructure for
  one component.
- A clasp is not threadable. Adding it to `BEAD_LIBRARY` would let it be
  inserted mid-strand, which is nonsense. It needs a strand-endpoint concept
  that does not exist yet, and that is a data-model change, not a material one.

`gold-endcap` covers the crimp/end connector, which *is* threadable.

## Out of scope here, but implied

Both sheets say "compound motifs are intentionally decomposed into reusable
parts", and page 5 describes petal + centre beads composing a sunflower, with a
"strung pattern unit" of gold seed → green faceted → gold seed. That is a
motif/pattern composition feature in the data model, well beyond materials.
Flagging so it isn't discovered late.
