/**
 * The solar-system dashboard, ported from the Python solar_system_dashboard (render_solar.py):
 * a top-down map of the planets around the sun (ecliptic north up, square-root distances)
 * with real asteroids, then Earth's distance from the sun, the nearest planet to Earth, and
 * every planet's distance from the sun. Black ground.
 *
 * Planets keep their natural colours in both palettes; the panel dithers them. The palette
 * only sets the six inks (ground, text, accents, stars).
 */
import { PALETTES } from '../shared/palette.js';
import { text } from '../shared/svg.js';
import { localDate } from '../shared/time-zone.js';
import { describeSolarSystem, PLANET_NAMES, KM_PER_AU } from './planet-positions.js';
import { layOutMap, MAP } from './map-layout.js';
import { STARS, SPARKLES } from './starfield.js';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Natural planet colours and surface-feature colours, from render_solar.py's PLANET_RGB. */
const SURFACE = Object.freeze({
  Mercury: '#9c968f', 'rock shadow': '#5e5854', 'crater rim': '#bfb7ac',
  Venus: '#d5a862', 'gold clouds': '#ecc685', 'cream clouds': '#fadda9',
  Earth: '#2064c0', continents: '#46924d', ice: '#ebf6f6',
  Mars: '#b96441', 'rust plains': '#da8b5e', 'dark plains': '#764234',
  Jupiter: '#e7d1b5', 'tan belt': '#bf8f70', 'brown belt': '#946856', 'pale zone': '#f7e7cc', 'red spot': '#b65239', 'storm center': '#d87251',
  Saturn: '#ddc28e', 'pale band': '#f2dcac', 'muted band': '#c09d6b', 'outer rings': '#c4b79b', 'inner rings': '#ebdfc0',
  Uranus: '#99d4d6', haze: '#bbe5e5', 'cyan band': '#81c0c8',
  Neptune: '#4d7ec7', 'blue band': '#649bdc', 'cloud streak': '#a6c9ef',
});

/**
 * Surface details as fractions of the planet's radius (render_solar.py draw_planet):
 * ellipse [left, top, right, bottom, colour] or band [centre offset, thickness, colour].
 */
const SURFACE_DETAILS = Object.freeze({
  Mercury: { ellipses: [[-0.66, -0.53, -0.05, 0.10, 'crater rim'], [-0.61, -0.49, -0.13, 0.02, 'rock shadow'], [0.08, 0.12, 0.55, 0.56, 'rock shadow']] },
  Venus: { bands: [[-0.33, 0.30, 'gold clouds']], ellipses: [[-0.64, -0.48, 0.30, -0.27, 'cream clouds'], [-0.46, 0.23, 0.62, 0.49, 'gold clouds']] },
  Earth: { ellipses: [[0.19, -0.14, 0.73, 0.35, 'continents'], [-0.27, -0.88, 0.26, -0.61, 'ice'], [-0.24, 0.57, 0.29, 0.85, 'ice']] },
  Mars: { ellipses: [[-0.38, -0.84, 0.39, -0.61, 'ice'], [-0.71, -0.20, 0.19, 0.20, 'rust plains'], [-0.22, 0.24, 0.68, 0.53, 'dark plains']] },
  Jupiter: {
    bands: [[-0.65, 0.14, 'tan belt'], [-0.28, 0.20, 'brown belt'], [-0.02, 0.18, 'pale zone'], [0.27, 0.23, 'tan belt'], [0.62, 0.13, 'brown belt']],
    ellipses: [[-0.13, 0.12, 0.65, 0.52, 'red spot'], [0.01, 0.20, 0.52, 0.42, 'storm center']],
  },
  Saturn: { bands: [[-0.40, 0.22, 'pale band'], [0.42, 0.18, 'muted band']] },
  Uranus: { bands: [[-0.42, 0.23, 'haze'], [0.29, 0.21, 'cyan band']] },
  Neptune: { bands: [[-0.33, 0.26, 'blue band']], ellipses: [[-0.63, -0.42, 0.08, -0.29, 'cloud streak'], [0.08, 0.20, 0.69, 0.32, 'cloud streak']] },
});

/** Earth's main continent, as pixel offsets from its centre. */
const EARTH_CONTINENT = [[-6, -3], [-3, -6], [1, -4], [-1, 0], [-3, 1], [-2, 5], [-5, 1]];
/** Saturn's rings: [x radius, y radius, colour], outer first. */
const SATURN_RINGS = [[29, 9, 'outer rings'], [25, 6, 'inner rings']];

/** The page ground: this view draws on the palette's black. */
export const solarSystemGround = config => PALETTES[config.palette].bk;

const f1 = n => n.toFixed(1);

function planetMarkup({ name, x, y, radius }, ink) {
  let svg = `<circle cx="${f1(x)}" cy="${f1(y)}" r="${radius + 5}" fill="${ink.bk}"/>`; // dark halo
  const rings = side => SATURN_RINGS.map(([rx, ry, colour]) => (side === 'back'
    ? `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="${ry}" fill="none" stroke="${SURFACE[colour]}" stroke-width="2"/>`
    // Front half: the arc below the disc, drawn over it.
    : `<path d="M${f1(x + rx)} ${f1(y)}A${rx} ${ry} 0 0 1 ${f1(x - rx)} ${f1(y)}" fill="none" stroke="${SURFACE[colour]}" stroke-width="2"/>`)).join('');
  if (name === 'Saturn') svg += rings('back');
  svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${radius}" fill="${SURFACE[name]}"/>`;

  const { bands = [], ellipses = [] } = SURFACE_DETAILS[name];
  if (bands.length) {
    // Python draws bands as rows clipped 1 px inside the disc edge.
    svg += `<clipPath id="disc-${name}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${radius - 1}"/></clipPath><g clip-path="url(#disc-${name})">`;
    for (const [offset, thickness, colour] of bands) {
      svg += `<rect x="${f1(x - radius)}" y="${f1(y + radius * (offset - thickness / 2))}" width="${2 * radius}" height="${f1(radius * thickness + 1)}" fill="${SURFACE[colour]}"/>`;
    }
    svg += '</g>';
  }
  if (name === 'Earth') svg += `<polygon points="${EARTH_CONTINENT.map(([dx, dy]) => `${f1(x + dx)},${f1(y + dy)}`).join(' ')}" fill="${SURFACE.continents}"/>`;
  for (const [left, top, right, bottom, colour] of ellipses) {
    svg += `<ellipse cx="${f1(x + radius * (left + right) / 2)}" cy="${f1(y + radius * (top + bottom) / 2)}" rx="${f1(radius * (right - left) / 2)}" ry="${f1(radius * (bottom - top) / 2)}" fill="${SURFACE[colour]}"/>`;
  }
  if (name === 'Saturn') svg += rings('front');
  return svg;
}

/** An irregular rock outline in a (2·size+1) px square, as in render_solar.py. */
function rockMarkup({ x, y, size }) {
  const left = Math.round(x) - size, top = Math.round(y) - size, half = Math.floor(size / 2);
  const outline = [[0, size], [size - half, 0], [size + half, 1], [2 * size, size + half], [size + 1, 2 * size], [1, size + half]];
  return `<polygon points="${outline.map(([dx, dy]) => `${left + dx},${top + dy}`).join(' ')}" fill="url(#stipple)"/>`;
}

/**
 * @param {import('../config.js').Config} config
 * @param {number} now  the instant to draw (epoch ms)
 * @returns {string} SVG markup for a 1200 × 1600 page
 */
export function renderSolarSystem(config, now) {
  const ink = PALETTES[config.palette];
  const { planets, nearestToEarth } = describeSolarSystem(now);
  const map = layOutMap(now, { moons: config.moons });
  const earth = planets.find(p => p.name === 'Earth');

  // keep-spaces (styled in index.html) keeps the double spaces Python uses as separators ("TUE  NOV 17").
  let svg = `<g class="keep-spaces"><rect width="1200" height="1600" fill="${solarSystemGround(config)}"/>`;
  // Black-and-white stipple reads as grey on the six-colour panel.
  svg += `<defs><pattern id="stipple" width="2" height="2" patternUnits="userSpaceOnUse"><rect x="1" width="1" height="1" fill="${ink.wh}"/><rect y="1" width="1" height="1" fill="${ink.wh}"/></pattern></defs>`;

  /* header */
  const local = localDate(now, config.tz);
  svg += `<rect x="60" y="44" width="18" height="7" fill="${ink.ye}"/>`;
  svg += text(94, 64, 'PLANETARY POSITIONS', 25, ink.wh, { ls: 5 });
  svg += text(1140, 64, `${WEEKDAYS[local.getUTCDay()]}  ${MONTHS[local.getUTCMonth()]} ${local.getUTCDate()}, ${local.getUTCFullYear()}`, 25, ink.ye, { a: 'end', ls: 4 });

  /* map, back to front as in Python: stars, asteroids, orbits, sun, planets, labels */
  for (const [x, y, radius, colour] of STARS) svg += `<circle cx="${x}" cy="${y}" r="${radius}" fill="${ink[colour]}"/>`;
  for (const [x, y, colour] of SPARKLES) {
    svg += `<polygon points="${x},${y - 16} ${x + 3},${y - 3} ${x + 16},${y} ${x + 3},${y + 3} ${x},${y + 16} ${x - 3},${y + 3} ${x - 16},${y} ${x - 3},${y - 3}" fill="${ink[colour]}"/>`;
  }
  for (const rock of map.rocks) svg += rockMarkup(rock);
  for (const { dots } of map.orbitGuides) for (const [x, y] of dots) svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="1" fill="${ink.wh}"/>`;
  svg += `<circle cx="${MAP.centreX}" cy="${MAP.centreY}" r="30" fill="none" stroke="${ink.ye}" stroke-width="2"/>`;
  svg += `<circle cx="${MAP.centreX}" cy="${MAP.centreY}" r="23" fill="${ink.ye}"/>`;
  svg += text(MAP.centreX, MAP.centreY + 5, 'SUN', 14, ink.bk, { a: 'middle' });
  for (const planet of map.planets) svg += planetMarkup(planet, ink);
  for (const { name, box, fontSize, text: at, leader } of map.labels) {
    if (leader) svg += `<line x1="${f1(leader.x1)}" y1="${f1(leader.y1)}" x2="${f1(leader.x2)}" y2="${f1(leader.y2)}" stroke="${ink.wh}" stroke-width="1"/>`;
    svg += `<rect x="${f1(box.left)}" y="${f1(box.top)}" width="${f1(box.right - box.left)}" height="${f1(box.bottom - box.top)}" fill="${ink.bk}"/>`;
    svg += text(at.x, at.y, name, fontSize, ink.wh);
  }
  for (const { x, y } of map.moons) svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="${ink.bk}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="3" fill="${ink.wh}"/>`;

  /* title */
  svg += text(600, 1198, 'Solar System', 111, ink.wh, { a: 'middle' });
  const caption = 'Ecliptic north  ·  Square-root distance scale' + (config.moons ? '  ·  Moon offsets enlarged' : '');
  svg += text(600, 1253, caption, 26, ink.ye, { w: 500, a: 'middle' });

  /* Earth to sun, and the nearest planet to Earth */
  const infoBlock = (x, colour, label, value, detail) =>
    `<rect x="${x}" y="1288" width="8" height="126" fill="${colour}"/>`
    + text(x + 30, 1312, label, 22, ink.wh, { ls: 3 }) + text(x + 30, 1373, value, 54, ink.wh) + text(x + 30, 1408, detail, 25, ink.wh, { w: 500 });
  svg += infoBlock(60, ink.bl, 'EARTH TO SUN', `${earth.distanceFromSun.toFixed(3)} AU`, `${(earth.distanceFromSun * KM_PER_AU / 1e6).toFixed(1)} million km`);
  svg += infoBlock(620, ink.ye, 'NEAREST PLANET TO EARTH', nearestToEarth.name, `${nearestToEarth.distanceFromEarth.toFixed(3)} AU away`);

  /* distance strip */
  svg += `<rect x="60" y="1440" width="1081" height="2" fill="${ink.bl}"/>`;
  svg += text(600, 1475, 'DISTANCE FROM THE SUN  /  AU', 21, ink.wh, { a: 'middle', ls: 3 });
  PLANET_NAMES.forEach((name, i) => {
    const x = 60 + (1200 - 120) / 8 * (i + 0.5);
    svg += `<circle cx="${x}" cy="1502" r="7" fill="${SURFACE[name]}"/>`;
    svg += text(x, 1537, name, 20, ink.wh, { a: 'middle' });
    svg += text(x, 1573, planets[i].distanceFromSun.toFixed(2), 27, ink.wh, { a: 'middle' });
  });

  return svg + '</g>';
}
