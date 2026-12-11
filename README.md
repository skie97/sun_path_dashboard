# Sun Path and Solar System Dashboard

A 1200 × 1600 dashboard for colour E Ink displays such as the Seeed E1004. By day it shows a sun-path chart on a white background; at night it shows the solar system on a black background, a browser version of the [Solar System Dashboard](https://github.com/skie97/solar_system_dashboard). Both use the same six-colour palette and Inter typeface.

The page switches by itself: the sun path from civil dawn to civil dusk (while the sun is no more than 6° below the horizon), and the solar system the rest of the time. One URL is enough for a display that cannot change pages by time of day.

The dashboard is a static web page. The display loads `index.html`, and its JavaScript modules in `src/` draw everything in the browser, so no build step, server code, API or credentials are needed.

## What it shows

### Sun path (day)

The sky chart is a top-down view of the sky. The horizon is the outer ring, the point straight overhead is the centre, and the dotted rings mark 30° and 60° above the horizon. The chart is turned so that the facing direction of the wall (336°, NNW, by default) is at the top. N is marked in red.

| Element | Meaning |
| --- | --- |
| Thick yellow line with dots | Today's sun track, with a dot at each hour of local time |
| Yellow "NOW" disc | The sun's position when the page was drawn (hidden when the sun is down) |
| Red dotted line | June solstice track |
| Black dotted line | Equinox track |
| Blue dotted line | December solstice track |
| Green arc and dashed green line | The side of the sky the wall faces, and the wall itself |

Below the chart:

- **Sun now:** the sun's height above the horizon, its compass bearing, and whether it is in front of or behind the wall.
- **Daylight:** the length of the day, with sunrise and sunset times.
- **Sun on wall:** how long the sun is above the horizon and in front of the wall today, and the times when that happens. This assumes a flat wall with nothing blocking it. It does not account for nearby buildings, trees or overhangs.
- **Table:** civil dawn and dusk (sun 6° below the horizon), sunrise, solar noon, sunset, the sun's height at noon, and the compass bearings of sunrise and sunset.

### Solar system (night)

A top-down map of the eight planets around the sun, with ecliptic north up. Distances from the sun use a square-root scale, so the inner planets and Neptune fit on one page. Dotted rings are the planets' orbits.

- **Asteroids:** the 300 largest main-belt asteroids and the 60 largest Jupiter Trojans, drawn at their real positions. The Trojans gather about 60° ahead of and behind Jupiter. Ceres is labelled.
- **Earth to sun:** Earth's distance from the sun in AU and kilometres.
- **Nearest planet to Earth:** which planet is closest to Earth now, and how far.
- **Distance strip:** every planet's distance from the sun in AU.
- **Moons (optional, `moons=1`):** white dots for the Moon, Io, Europa, Ganymede, Callisto, Titan, Titania and Triton, set a fixed distance from their planet in the direction the moon really is. The distances are enlarged so the dots are visible, and say nothing about how far each moon really is. See [Moon dots: known limits](#moon-dots-known-limits).

The page redraws itself every minute, and switches dashboards at dawn and dusk. On a display that refreshes every 30 minutes, each refresh shows that moment.

## Hosting

Any static host works. With GitHub Pages:

1. Keep `index.html`, `src/`, `vendor/` and `.nojekyll` in the root of the repository.
2. Under **Settings → Pages → Build and deployment**, choose **Deploy from a branch** and select the branch and the `/ (root)` folder.
3. Point the display at `https://<owner>.github.io/<repository>/`.

To preview locally, serve the folder with a local web server, for example `python -m http.server`, and open `http://localhost:8000/`. Opening `index.html` straight from disk (`file://`) does not work, because browsers do not load JavaScript modules from disk.

## Development

Run the tests with `npm test` (Node.js 20 or later, no packages to install). `vendor/astronomy.js` is [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT licence), copied unchanged from the npm package's `esm/astronomy.js`.

## Upkeep

The page runs without changes, but some of its data ages. Nothing is scheduled, so set yourself a reminder.

| What | How often | Why |
| --- | --- | --- |
| Asteroid orbits | Every 1–2 years | Positions drift from reality by about 0.005 AU a year |
| Titan, Titania and Triton | Check about 2034; refit Triton then (only with `moons=1`) | Triton's fitted direction slowly drifts: 1.4° off by 2036 |
| astronomy-engine | Optional | Only for fixes or new features |
| Reference drawings | After any intended change to a drawing | The tests compare drawings against them |

### Asteroid orbits (every 1–2 years)

Asteroid positions come from orbital elements in `src/solar-system/asteroid-orbits.js`, downloaded from the [NASA/JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html). The page moves each asteroid along a fixed orbit and ignores the pull of the planets, so positions slowly drift: Ceres is 0.014 AU off after three years, about 0.005 AU a year, which stays under a pixel on the map for a few years. To refresh:

1. Run `node --use-system-ca tools/fetch-asteroid-orbits.js`. It downloads the 300 largest main-belt asteroids and the 60 largest Jupiter Trojans, checks every value, and rewrites `asteroid-orbits.js`. `--use-system-ca` lets Node trust the operating system's certificates; without it the download can fail with a certificate error.
2. Run `npm test`. The asteroid tests should still pass. The solar-system reference drawings may fail, because rocks can move by a pixel or the list of largest asteroids can change. That is expected.
3. Run `node tools/update-golden-svgs.js` to accept the new drawings, check that `npm test` passes, and commit.

### Titan, Titania and Triton (check about 2034, only with `moons=1`)

The Moon and Jupiter's four large moons come from astronomy-engine and need no upkeep. Titan, Titania and Triton use two-harmonic formulas fitted to JPL Horizons data from 2025 to 2028, ported from the Python dashboard. The tests compare their direction with Horizons:

| Moon | 2025–2028 (fit window) | 2030 | 2032 | 2036 |
| --- | --- | --- | --- | --- |
| Titan | under 0.1° | 0.1° | 0.1° | 0.2° |
| Titania | under 0.1° | 0.0° | 0.3° | 0.0° |
| Triton | under 0.1° | 0.0° | 0.7° | 1.4° |

Titan and Titania hold up well. Triton's error grows because its tilted, backwards orbit slowly turns (precesses), which a fixed formula cannot follow. A couple of degrees is invisible at the dot's 31 px distance, so this matters only after many years. Around 2034, compare the dots with Horizons and refit if Triton is off by more than a few degrees. The tests can't warn you: they compare against Horizons vectors stored for fixed dates, so they keep passing as time goes on.

There is no tool for refitting yet. To refit, get planet-centred, ecliptic J2000 vectors for targets 606 (Titan, centre `500@699`), 703 (Titania, `500@799`) and 801 (Triton, `500@899`) from [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) every two days over a few years around a new epoch. Fit the constant, cos *t*, sin *t*, cos 2*t* and sin 2*t* terms of x, y and z by least squares, with *t* the orbital phase. Then update `HORIZONS_FITS` and `FIT_EPOCH` in `src/solar-system/moon-positions.js` and the reference vectors in `tests/moon-positions.test.js`.

### Moon dots: known limits

These come from how the map shows moons, not from the data, and are the same in the Python dashboard:

- **Only the direction is real.** Each dot sits a fixed distance from its planet (24 px for the Moon up to 66 px for Callisto), far more than to scale. It shows which way the moon lies, not how far.
- **Titania and Triton can be almost straight above or below their planet.** Uranus is tipped on its side and Triton's orbit is steeply tilted, so seen from above the ecliptic these moons sometimes lie nearly in line with the viewer. In January 2032 only 14% of Titania's distance from Uranus lies in the map's plane. The dot is still drawn at its full distance, so its direction looks more meaningful than it is, and it can jump to a very different direction between refreshes.
- **Crowded dots are moved outwards.** A dot that would land on the sun, another planet or another moon's dot is pushed further out along the same direction (up to 72 px more), so its distance from the planet can vary.
- **Only these eight moons are shown,** one or more per planet that has a large moon. The set matches the Python dashboard.

### astronomy-engine (optional)

`vendor/astronomy.js` is a copy of a fixed version, so the page never changes unless you replace the file. To upgrade, copy `esm/astronomy.js` from the new npm package (`npm pack astronomy-engine@<version>`) over it, keeping its licence header, and update the version above. Run `npm test`. If only the reference drawings fail, check the differences and accept them with `node tools/update-golden-svgs.js`.

### Reference drawings (after a drawing change)

`tests/fixtures/*-golden.json` holds the expected SVG for a few fixed moments. After an intended change to a drawing, check the difference, then run `node tools/update-golden-svgs.js` and commit the updated files with the change.

`src/solar-system/starfield.js` is generated from the Python dashboard's starfield by `python tools/export-starfield.py`. It only needs re-running if that starfield changes.

### Before sharing the code

The solar-system layout and the Titan, Titania and Triton formulas are ported from [skie97/solar_system_dashboard](https://github.com/skie97/solar_system_dashboard), a fork of MostlyFunctionalEngineering/solar_system_dashboard, which has no licence file. Confirm the original project's terms before redistributing this code.

## Settings

Add URL parameters to change the defaults, for example:

```
https://<owner>.github.io/<repository>/?facing=270&palette=device
```

| Parameter | Default | Purpose |
| --- | --- | --- |
| `lat` | `1.3370084183047615` | Latitude in decimal degrees (north is positive) |
| `lon` | `103.95550773799906` | Longitude in decimal degrees (east is positive) |
| `facing` | `336` | Direction the wall faces, in degrees clockwise from true north. This direction is drawn at the top of the chart. |
| `tz` | `Asia/Singapore` | IANA time zone for all times shown. Set this when you change the location. |
| `t` | current time | Draw a fixed moment instead of the current time, in ISO 8601 format, such as `2026-06-21T08:30`. Without an offset, the time is read in `tz`. |
| `view` | `auto` | `auto` switches by time of day; `sun-path` or `solar-system` always shows that dashboard. |
| `moons` | `0` | `1` shows the moon dots on the solar-system map. |
| `palette` | `pure` | Use `device` for the panel's measured colours instead of pure RGB. |
| `rotate` | `0` | Clockwise rotation in degrees: `0`, `90`, `180` or `270`. At `90` and `270` the layout becomes 1600 × 1200. |

In a regular browser, press **S** or double-click the page to open a settings panel. The panel saves its values in that browser's local storage. URL parameters take priority over saved settings.

## Display notes

- The drawing scales to fit the browser window. At a 1200 × 1600 viewport it is shown pixel for pixel.
- The browser needs JavaScript and a reasonably modern engine (recent Chrome, Chromium, WebKit or Firefox).
- The Inter font loads from Google Fonts. If the display has no internet access, the page falls back to Helvetica or Arial. To avoid that, download the Inter font files next to `index.html` and replace the Google Fonts `<link>` with a local `@font-face` rule.

## How it works

The sun's position is calculated in the page with [astronomy-engine](https://github.com/cosinekitty/astronomy), including atmospheric refraction while the sun is above the horizon. Sunrise and sunset are the moments the top of the sun touches the horizon (its centre 0.833° below the horizon, without refraction). Civil dawn and dusk are when the centre is 6° below. These times are found exactly by searching. Daylight and "sun on wall" durations are counted minute by minute, so they are accurate to about a minute.
