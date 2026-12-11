/**
 * Geometry of the solar-system map at an instant, ported from the Python dashboard's
 * render_solar.py: where the planets, orbit guide dots, labels and asteroid rocks go.
 *
 * Guarantees: labels stay inside MAP.labelBounds and never overlap each other, the sun or a
 * planet; rocks under a label, a planet or the sun are left out, except Ceres, which is
 * always shown and labelled when there is room.
 * Distances use a square-root scale and ignore height above the ecliptic (z), as in Python.
 */
import { describeSolarSystem, orbitGuide, semiMajorAxis, PLANET_NAMES } from './planet-positions.js';
import { asteroidPositions } from './asteroid-positions.js';

export const MAP = Object.freeze({
  centreX: 600,
  centreY: 585,
  // Pixels per √AU: 30.45 AU (Neptune's farthest) lands 475 px from the sun.
  scale: 475 / Math.sqrt(30.45),
  labelBounds: Object.freeze({ left: 35, right: 1165, top: 84, bottom: 1100 }),
});

/** Half-width of the square kept clear around the sun. */
export const SUN_CLEARANCE = 32;

/** Drawn planet radii (px). The view draws discs of these sizes. */
export const PLANET_RADII = Object.freeze({
  Mercury: 8, Venus: 8, Earth: 9, Mars: 8, Jupiter: 22, Saturn: 17, Uranus: 14, Neptune: 14,
});

/** Saturn's rings reach past its disc, so it keeps a wider space. */
const SATURN_CLEARANCE = 30, SATURN_LABEL_GAP = 32;

/** Label text sizes (px): planets as in Python; Ceres smaller, as a minor body. */
const PLANET_LABEL_SIZE = 25, CERES_LABEL_SIZE = 20;

/**
 * Advance widths of the label names in Inter SemiBold at 25 px, measured in the browser
 * with the page's Google Fonts Inter. Scaled linearly for other sizes.
 */
const LABEL_TEXT_WIDTH_AT_25_PX = Object.freeze({
  Mercury: 102.11, Venus: 75.87, Earth: 64.05, Mars: 61.07, Jupiter: 85.23,
  Saturn: 80.22, Uranus: 86.78, Neptune: 103.58, Ceres: 71.10,
});

/** Labels search outwards from their marker in steps until a free spot turns up. */
const LABEL_SEARCH_STEP = 14, LABEL_SEARCH_RANGE = 196;
/** Extra space kept clear of rocks around each planet label. */
const ROCK_LABEL_BUFFER = 10;
/** Roughly one orbit guide dot every this many pixels of orbit. */
const ORBIT_DOT_SPACING = 10;

/** Map point for a heliocentric ecliptic (x, y) in AU. */
export function projectToMap(x, y) {
  const distance = Math.hypot(x, y);
  if (distance === 0) return { x: MAP.centreX, y: MAP.centreY };
  const pixelsPerAu = MAP.scale / Math.sqrt(distance);
  return { x: MAP.centreX + x * pixelsPerAu, y: MAP.centreY - y * pixelsPerAu };
}

/** Rock size (px) for an asteroid diameter (km). */
const rockSize = diameter => (diameter >= 400 ? 5 : diameter >= 200 ? 4 : diameter >= 120 ? 3 : 2);

const square = (x, y, half) => ({ left: x - half, top: y - half, right: x + half, bottom: y + half });
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const pad = (box, by) => ({ left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by });

/**
 * Finds a free spot for a label: right, left, above, then below its marker, moving outwards.
 * Returns null when there is no room (Python drops such a label too).
 */
function placeLabel({ name, x, y, gap }, fontSize, occupied) {
  const width = Math.ceil(LABEL_TEXT_WIDTH_AT_25_PX[name] * fontSize / 25) + 12;
  const height = Math.round(fontSize * 1.28);
  const bounds = MAP.labelBounds;
  for (let distance = gap; distance <= gap + LABEL_SEARCH_RANGE; distance += LABEL_SEARCH_STEP) {
    const candidates = [[x + distance, y - height / 2], [x - distance - width, y - height / 2], [x - width / 2, y - distance - height], [x - width / 2, y + distance]];
    for (const [left, top] of candidates) {
      const box = { left, top, right: left + width, bottom: top + height };
      if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom) continue;
      if (occupied.some(area => overlaps(box, area))) continue;
      let leader = null;
      if (distance > gap) {
        // From the edge of the marker's clear space to the nearest point of the label.
        const endX = Math.min(Math.max(x, box.left), box.right), endY = Math.min(Math.max(y, box.top), box.bottom);
        const angle = Math.atan2(endY - y, endX - x);
        leader = { x1: x + gap * Math.cos(angle), y1: y + gap * Math.sin(angle), x2: endX, y2: endY };
      }
      return { name, box, fontSize, text: { x: left + 6, y: top + fontSize * 0.96 }, leader };
    }
  }
  return null;
}

/**
 * @param {number} instant  epoch ms
 * @returns {{
 *   planets: Array<{name, x, y, radius, clearance}>,
 *   orbitGuides: Array<{name, dots: Array<[number, number]>}>,
 *   labels: Array<{name, box: {left, top, right, bottom}, fontSize, text: {x, y}, leader: {x1, y1, x2, y2} | null}>,
 *   rocks: Array<{name, group: 'belt' | 'trojan', x, y, size}> }}
 *   All in page pixels. Labels may be fewer than markers if one has no room.
 */
export function layOutMap(instant) {
  const planets = describeSolarSystem(instant).planets.map(({ name, x, y }) => {
    const point = projectToMap(x, y), radius = PLANET_RADII[name];
    return { name, x: point.x, y: point.y, radius, clearance: name === 'Saturn' ? SATURN_CLEARANCE : radius + 5 };
  });

  const orbitGuides = PLANET_NAMES.map(name => {
    const dotCount = Math.round(2 * Math.PI * MAP.scale * Math.sqrt(semiMajorAxis(name)) / ORBIT_DOT_SPACING);
    return { name, dots: orbitGuide(name, instant, dotCount).map(({ x, y }) => { const p = projectToMap(x, y); return [p.x, p.y]; }) };
  });

  const asteroids = asteroidPositions(instant).map(({ name, group, x, y, diameter }) => ({ name, group, ...projectToMap(x, y), size: rockSize(diameter) }));
  const ceres = asteroids.find(a => a.name === 'Ceres');

  // Space taken before labels go down: the sun, the planets, and Ceres (always shown).
  const occupied = [square(MAP.centreX, MAP.centreY, SUN_CLEARANCE), ...planets.map(p => square(p.x, p.y, p.clearance)), square(ceres.x, ceres.y, ceres.size + 3)];

  // Planets nearest the sun first: the crowded middle gets first choice of spots.
  const labelOrder = [...planets].sort((a, b) => Math.hypot(a.x - MAP.centreX, a.y - MAP.centreY) - Math.hypot(b.x - MAP.centreX, b.y - MAP.centreY));
  const labels = [];
  for (const planet of labelOrder) {
    const gap = planet.name === 'Saturn' ? SATURN_LABEL_GAP : planet.radius + 9;
    const label = placeLabel({ name: planet.name, x: planet.x, y: planet.y, gap }, PLANET_LABEL_SIZE, occupied);
    if (label) { labels.push(label); occupied.push(label.box); }
  }
  const ceresLabel = placeLabel({ name: 'Ceres', x: ceres.x, y: ceres.y, gap: ceres.size + 7 }, CERES_LABEL_SIZE, occupied);
  if (ceresLabel) labels.push(ceresLabel);

  // Rocks stay clear of planet labels by a margin; Ceres's own small label only by its box.
  const rockKeepOut = [
    ...occupied.slice(0, planets.length + 1),
    ...labels.map(label => (label.name === 'Ceres' ? label.box : pad(label.box, ROCK_LABEL_BUFFER))),
  ];
  const rocks = asteroids.filter(rock => rock === ceres || !rockKeepOut.some(area => overlaps(square(rock.x, rock.y, rock.size + 1), area)));

  return { planets, orbitGuides, labels, rocks };
}
