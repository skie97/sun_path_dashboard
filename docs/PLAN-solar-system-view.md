# Feature plan: Solar System view, drawn in the browser

> **Status: delivered (December 2026).** This is the plan as it was written, kept for its
> reasoning. The [README](../README.md) describes what was built, how to use it and how to
> maintain it. Where they differ, the README is right. The main changes from this plan:
>
> - The asteroid belt shows real asteroids (JPL Small-Body Database elements), not the
>   Python dashboard's random rocks, and Ceres is labelled.
> - The starfield is exported by `tools/export-starfield.py` into `starfield.js`; there is no
>   `sky-decor.js` or `export-sky-decor.py`.
> - `smoke.html` confirmed that SeeedCraft runs ES modules and was deleted, so no build step
>   was needed.
> - Moons (step 8) are measured against JPL Horizons; see the README for their accuracy.

## Requirement

One static GitHub Pages URL that the Seeed E1004 (via SeeedCraft) loads on every refresh.
The page decides **in the browser** which dashboard to draw for the current moment:

- **Sun path** from civil dawn to civil dusk at the configured location (confirmed rule).
- **Solar system**, a JavaScript port of
  [skie97/solar_system_dashboard](https://github.com/skie97/solar_system_dashboard), at night.

No Python, no PNG and no scheduled GitHub Action are needed.

## Astronomy engine (decided)

All astronomy is done by [astronomy-engine](https://github.com/cosinekitty/astronomy)
(MIT, v2.1.19, the same library and version the Python project uses for its moons). It
replaces both the NOAA equations in the sun-path page and the JPL Table 1 elements in the
Python `orbits.py`:

- Heliocentric planet vectors (VSOP87-derived, about 1 arcminute) rotated to the ecliptic.
- The sun's altitude and azimuth, and exact searches for rise, set and twilight times
  (instead of stepping minute by minute).
- The Moon and the Galilean moons, for the optional moons layer.

It is vendored as `vendor/astronomy.js` with its licence, so the display never depends on a CDN.
On the √-scale map 1 arcminute is about 0.14 px at Neptune, so the gain is in the printed
distances and times, not the picture. The JS output will differ slightly from the Python PNG.
That is expected, and tests use astronomy-engine itself as the reference.

## What is being ported

| Part | Python source | Port |
| --- | --- | --- |
| Planet positions | JPL Table 1 elements, Kepler solve, heliocentric J2000 ecliptic | `Astronomy.HelioVector` + `Rotation_EQJ_ECL` |
| Map projection | Screen radius = `475/√30.45 · √r`, centre (600, 585), z ignored, y flipped | Plain JS |
| Starfield | `random.Random(42)` (MT19937) | Export the points once from Python as a constant, so the layout matches exactly. |
| Asteroid belt | 148 random decorative rocks between 2.2 and 3.2 AU (`Random(64)`) | **Real asteroids (decided):** the 300 largest main-belt asteroids and 60 largest Jupiter Trojans, from JPL Small-Body Database elements, moved along two-body Kepler orbits. Error is about 0.0001 AU near the elements' epoch and about 0.014 AU three years later (under a pixel). Refresh with `node --use-system-ca tools/fetch-asteroid-orbits.js` every year or two. Rocks that overlap labels or the sun are still hidden. |
| Planet label placement | Candidate search inside the map bounds | Plain JS, as a pure function |
| Moons (optional, `SHOW_MOONS`) | astronomy-engine (Moon, Galilean moons) + Fourier fits (Titan, Titania, Triton) | astronomy-engine for the first five. The three Fourier fits are ported as constants. |
| Info blocks, distance strip, header | Pillow text | SVG text |
| Palettes | `pure` / `device` six-colour, black background | Already in the sun-path page. Share it. |

The sun-path page uses a white background and the solar-system page a black one. Both are
kept as designed.

## Architecture

### Decision: ES modules, no bundler, SVG output, `node --test`

```
index.html                     shell: <svg id="stage">, settings form, <script type="module" src="src/main.js">
smoke.html                     one-off check that SeeedCraft runs module scripts (deleted after)
.nojekyll                      serve files as-is, skip the Jekyll build
package.json                   {"type":"module","scripts":{"test":"node --test"}}  (no dependencies)
vendor/astronomy.js            astronomy-engine 2.1.19, ES module build, MIT licence header kept
src/
  main.js                      adapter: read config, pick view, render, minute tick, settings panel
  config.js                    URL params + localStorage → validated Config (the only input boundary)
  dashboard-schedule.js        chooseView(config, instant) → 'sun-path' | 'solar-system'   (pure)
  shared/palette.js            pure / device palettes
  shared/time-zone.js          tzOffset, localDayStart, formatting
  shared/svg.js                text(), escape(), rotation wrapper
  sun-path/sun-day.js          sunrise, sunset, twilight, noon, sun-on-wall interval   (pure)
  sun-path/sun-path-view.js    renderSunPath(config, instant) → SVG markup string
  solar-system/planet-positions.js   heliocentric ecliptic positions, distances, nearest planet
  solar-system/asteroid-orbits.js   generated: JPL elements for 360 asteroids
  solar-system/asteroid-positions.js   Kepler propagation of those elements
  solar-system/sky-decor.js          star points (generated constant)
  solar-system/map-layout.js         projection, label placement, belt filtering   (pure)
  solar-system/solar-system-view.js  renderSolarSystem(config, instant) → SVG markup string
tests/
  *.test.js                    node:test, zero dependencies
  fixtures/                    golden SVGs and reference values
tools/
  export-sky-decor.py          one-off: dumps the Python star points
  fetch-asteroid-orbits.js     refreshes asteroid-orbits.js from the JPL Small-Body Database
  update-golden-svgs.js        regenerates reference SVGs after a reviewed change
```

Why this shape:

- **Static hosting is unchanged.** GitHub Pages serves `.js` files with the right MIME type,
  so native `<script type="module">` works with "Deploy from a branch". No Actions, no build.
- **Each view is a pure function `(config, instant) → SVG string`.** Time is a parameter, not
  read inside the view, so every view is testable in Node for a fixed instant. No DOM, no
  network, no clock. `main.js` is the only place that reads `Date.now()` and touches the DOM.
- **SVG, not canvas**, because it matches the existing page, keeps text sharp at any scale,
  and lets the output be compared as a string in tests. Canvas would need a DOM shim to test.
- **A schedule module, not URL switching**, because SeeedCraft loads one URL. The page itself
  decides what to draw.

### View selection

`?view=auto|sun-path|solar-system`, defaulting to `auto`. `auto` shows the sun path from civil
dawn to civil dusk (sun 6° below the horizon) at the configured location, and the solar
system otherwise. On days where the sun never reaches −6° the sun path is shown all day,
and on days where it never rises above −6° the solar system is shown all day.

### Trade-off accepted

Native modules do not load from `file://` (Chrome blocks module scripts from that origin).
Local preview becomes `npx serve .` or `python -m http.server`, and the README must be
updated. The alternative is keeping one inline `<script>`, which would make the file
about 1,000 lines with no testable units. That is worse for a feature this size.

## Delivery plan (one commit each, TDD)

1. **Modules + vendor + smoke page.** Move the inline script into `src/` modules with no
   change in behaviour, checked by golden SVGs captured from the current page for fixed
   instants. Vendor astronomy-engine. Add `smoke.html` for the SeeedCraft check.
2. **Sun maths on astronomy-engine.** Swap the NOAA code in `sun-day.js`. Tests check that
   rise, set, dawn, dusk and noon agree with the old values within 1 minute, then the
   golden SVGs are regenerated.
3. **Planet positions.** Thin layer over astronomy-engine: distances from the sun and from
   Earth, and the nearest planet (Earth excluded).
4. **Real asteroids** (done), then **map layout.** Tests for the √-scale projection (Neptune at about 472 px), label
   boxes staying inside x∈[35,1165], y∈[84,1100], and belt rocks skipped where they overlap
   labels.
5. **Solar-system view.** Header, map, title, info blocks and distance strip as SVG. Check
   it by eye against the Python preview with `?view=solar-system&t=2026-11-17T16:15Z`.
6. **Schedule + settings.** `chooseView` tests at dawn and dusk boundaries and on polar
   days. The settings panel gains a View field.
7. **README.** Document the new parameters and how to preview locally.
8. *(Optional)* **Moons.** `?moons=1`.

## Risks

| Risk | Mitigation |
| --- | --- |
| SeeedCraft's screenshot browser may not support ES modules | Point the display at `smoke.html` once. If modules fail, add a tiny build (esbuild → single `dist/index.html`) published by an Action. The module layout stays the same. |
| Capture happens before rendering finishes | Render synchronously after `document.fonts.ready`, which the page already does, and set `<html data-ready>`. |
| Renderer's clock or time zone differs from yours | All local times use `config.tz`, never the browser's zone, as the page already does. |
| Hidden Python quirks (z ignored on the map) | Copy them on purpose so the output matches. Document them in code comments. |
| Licence | The source repo is a fork of MostlyFunctionalEngineering/solar_system_dashboard and has no LICENSE file. Confirm the upstream licence allows porting (or that you own it) before copying layout and the Fourier constants. |
