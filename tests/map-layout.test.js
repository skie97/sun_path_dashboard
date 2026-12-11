import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOutMap, projectToMap, MAP } from '../src/solar-system/map-layout.js';
import { PLANET_NAMES } from '../src/solar-system/planet-positions.js';
import { moonOffsets } from '../src/solar-system/moon-positions.js';

const PREVIEW_INSTANT = Date.parse('2026-11-17T16:15:00Z');
// Spread over the years the display will plausibly run, plus the preview date.
const INSTANTS = [PREVIEW_INSTANT, ...[2027, 2028, 2030, 2033, 2036, 2040].map(year => Date.UTC(year, (year * 5) % 12, 9))];

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const square = (x, y, half) => ({ left: x - half, top: y - half, right: x + half, bottom: y + half });

test('should_scale_distance_by_its_square_root', () => {
  // Python: ORBIT_SCALE = 475 / √30.45, so a body at 30.45 AU sits 475 px from the sun.
  const neptuneLike = projectToMap(30.45, 0);
  assert.ok(Math.abs(neptuneLike.x - MAP.centreX - 475) < 1e-9);
  const quarter = projectToMap(0, 30.45 / 4);
  assert.ok(Math.abs(MAP.centreY - quarter.y - 475 / 2) < 1e-9, 'y grows upwards on the map');
});

test('should_put_a_body_at_the_sun_at_the_centre_instead_of_dividing_by_zero', () => {
  assert.deepEqual(projectToMap(0, 0), { x: MAP.centreX, y: MAP.centreY });
});

test('should_place_planets_where_the_python_preview_drew_them', () => {
  // Disc centres read off the Python preview image (2026-11-17 16:15 UTC), ±3 px.
  const PREVIEW_PIXELS = { Jupiter: [459, 444], Saturn: [857, 527], Uranus: [771, 246], Neptune: [1069, 560] };
  const { planets } = layOutMap(PREVIEW_INSTANT);
  for (const [name, [x, y]] of Object.entries(PREVIEW_PIXELS)) {
    const planet = planets.find(p => p.name === name);
    assert.ok(Math.hypot(planet.x - x, planet.y - y) <= 3, `${name} at ${planet.x.toFixed(1)}, ${planet.y.toFixed(1)}`);
  }
});

test('should_draw_an_orbit_guide_dot_about_every_10_px', () => {
  const { orbitGuides } = layOutMap(PREVIEW_INSTANT);
  assert.deepEqual(orbitGuides.map(g => g.name), PLANET_NAMES);
  for (const { name, dots } of orbitGuides) {
    const gaps = dots.map((d, i) => Math.hypot(d[0] - dots[(i + 1) % dots.length][0], d[1] - dots[(i + 1) % dots.length][1]));
    const mean = gaps.reduce((a, b) => a + b) / gaps.length;
    assert.ok(mean > 8 && mean < 12, `${name}: mean spacing ${mean.toFixed(1)} px`);
  }
});

for (const instant of INSTANTS) {
  const date = new Date(instant).toISOString().slice(0, 10);

  test(`should_label_every_planet_and_ceres_inside_the_map_area_on_${date}`, () => {
    const { labels } = layOutMap(instant);
    assert.deepEqual(labels.map(l => l.name).sort(), [...PLANET_NAMES, 'Ceres'].sort());
    for (const { name, box } of labels) {
      assert.ok(box.left >= MAP.labelBounds.left && box.right <= MAP.labelBounds.right
        && box.top >= MAP.labelBounds.top && box.bottom <= MAP.labelBounds.bottom, `${name} outside: ${JSON.stringify(box)}`);
    }
  });

  test(`should_keep_labels_clear_of_each_other_the_sun_and_the_planets_on_${date}`, () => {
    const { labels, planets } = layOutMap(instant);
    const obstacles = [square(MAP.centreX, MAP.centreY, 32), ...planets.map(p => square(p.x, p.y, p.clearance))];
    labels.forEach((label, i) => {
      for (const other of labels.slice(i + 1)) assert.ok(!overlaps(label.box, other.box), `${label.name} overlaps ${other.name}`);
      for (const obstacle of obstacles) assert.ok(!overlaps(label.box, obstacle), `${label.name} covers a planet or the sun`);
    });
  });

  test(`should_hide_rocks_under_labels_planets_and_the_sun_on_${date}`, () => {
    const { rocks, labels, planets } = layOutMap(instant);
    const keepOut = [
      square(MAP.centreX, MAP.centreY, 32),
      ...planets.map(p => square(p.x, p.y, p.clearance)),
      ...labels.filter(l => l.name !== 'Ceres').map(({ box }) => ({ left: box.left - 10, top: box.top - 10, right: box.right + 10, bottom: box.bottom + 10 })),
    ];
    for (const rock of rocks.filter(r => r.name !== 'Ceres')) {
      const footprint = square(rock.x, rock.y, rock.size + 1);
      assert.ok(!keepOut.some(area => overlaps(footprint, area)), `${rock.name} is hidden by a label, planet or the sun`);
    }
  });
}

test('should_always_show_ceres_and_draw_bigger_rocks_for_bigger_asteroids', () => {
  const { rocks } = layOutMap(PREVIEW_INSTANT);
  const ceres = rocks.find(r => r.name === 'Ceres');
  assert.ok(ceres, 'Ceres is visible');
  assert.equal(ceres.size, Math.max(...rocks.map(r => r.size)));
  assert.ok(rocks.some(r => r.size === 2), 'the smallest asteroids get the smallest rocks');
});

test('should_show_most_of_the_asteroids', () => {
  // Labels hide some rocks, but the belt and the Trojan clouds should stay recognisable.
  const { rocks } = layOutMap(PREVIEW_INSTANT);
  assert.ok(rocks.filter(r => r.group === 'belt').length > 200);
  assert.ok(rocks.filter(r => r.group === 'trojan').length > 30);
});

test('should_draw_a_leader_line_only_when_a_label_had_to_move_away_from_its_planet', () => {
  for (const label of layOutMap(PREVIEW_INSTANT).labels) {
    if (!label.leader) continue;
    const { x1, y1, x2, y2 } = label.leader;
    assert.ok(Math.hypot(x2 - x1, y2 - y1) > 0, `${label.name} leader has length`);
    const { box } = label;
    assert.ok(x2 >= box.left && x2 <= box.right && y2 >= box.top && y2 <= box.bottom, `${label.name} leader ends on its label`);
  }
});

// ---------- moons (optional layer) ----------
test('should_leave_moons_off_unless_asked', () => {
  assert.deepEqual(layOutMap(PREVIEW_INSTANT).moons, []);
});

for (const instant of INSTANTS) {
  const date = new Date(instant).toISOString().slice(0, 10);

  test(`should_put_each_moon_dot_in_the_direction_of_its_moon_on_${date}`, () => {
    const { moons, planets } = layOutMap(instant, { moons: true });
    const offsets = moonOffsets(instant);
    assert.equal(moons.length, offsets.length);
    for (const offset of offsets) {
      const dot = moons.find(m => m.name === offset.name), host = planets.find(p => p.name === offset.host);
      const drawn = Math.atan2(-(dot.y - host.y), dot.x - host.x), actual = Math.atan2(offset.y, offset.x);
      const error = Math.abs(((drawn - actual) * 180 / Math.PI + 540) % 360 - 180);
      assert.ok(error < 0.5, `${offset.name} drawn ${error.toFixed(2)}° off its direction`);
      assert.ok(Math.hypot(dot.x - host.x, dot.y - host.y) >= 24 - 1e-9, `${offset.name} too close to ${offset.host}`);
    }
  });

  test(`should_keep_moon_dots_clear_of_the_sun_other_planets_and_each_other_on_${date}`, () => {
    const { moons, planets } = layOutMap(instant, { moons: true });
    const hosts = Object.fromEntries(moonOffsets(instant).map(m => [m.name, m.host]));
    moons.forEach((dot, i) => {
      assert.ok(Math.hypot(dot.x - MAP.centreX, dot.y - MAP.centreY) >= 35, `${dot.name} on the sun`);
      for (const planet of planets.filter(p => p.name !== hosts[dot.name])) {
        const clearance = planet.name === 'Saturn' ? 32 : planet.radius + 9;
        assert.ok(Math.hypot(dot.x - planet.x, dot.y - planet.y) >= clearance, `${dot.name} on ${planet.name}`);
      }
      for (const other of moons.slice(0, i)) assert.ok(Math.hypot(dot.x - other.x, dot.y - other.y) >= 11, `${dot.name} on ${other.name}`);
    });
  });

  test(`should_keep_labels_and_rocks_off_moon_dots_on_${date}`, () => {
    const { moons, labels, rocks } = layOutMap(instant, { moons: true });
    for (const dot of moons) {
      const area = square(dot.x, dot.y, 7);
      for (const { name, box } of labels) assert.ok(!overlaps(box, area), `${name} label covers ${dot.name}`);
      for (const rock of rocks.filter(r => r.name !== 'Ceres')) {
        assert.ok(!overlaps(square(rock.x, rock.y, rock.size + 1), area), `${rock.name} under ${dot.name}`);
      }
    }
  });
}
