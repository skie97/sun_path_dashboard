# Sun Path Dashboard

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
- **Moons (optional, `moons=1`):** white dots for the Moon, Io, Europa, Ganymede, Callisto, Titan, Titania and Triton, set a fixed distance from their planet in the direction the moon really is. The distances are enlarged so the dots are visible. Titan, Titania and Triton use fitted formulas that are most accurate around 2027 and drift by a few degrees a year after that.

The page redraws itself every minute, and switches dashboards at dawn and dusk. On a display that refreshes every 30 minutes, each refresh shows that moment.

## Hosting

Any static host works. With GitHub Pages:

1. Keep `index.html`, `src/`, `vendor/` and `.nojekyll` in the root of the repository.
2. Under **Settings → Pages → Build and deployment**, choose **Deploy from a branch** and select the branch and the `/ (root)` folder.
3. Point the display at `https://<owner>.github.io/<repository>/`.

To preview locally, serve the folder with a local web server, for example `python -m http.server`, and open `http://localhost:8000/`. Opening `index.html` straight from disk (`file://`) does not work, because browsers do not load JavaScript modules from disk.

## Development

Run the tests with `npm test` (Node.js 20 or later, no packages to install). `vendor/astronomy.js` is [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT licence), copied unchanged from the npm package's `esm/astronomy.js`.

Asteroid positions come from orbital elements in `src/solar-system/asteroid-orbits.js`, downloaded from the [NASA/JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html). The page moves each asteroid along a fixed orbit, which slowly drifts from reality, so refresh the elements every year or two with `node --use-system-ca tools/fetch-asteroid-orbits.js`, run the tests, and commit the result.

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
