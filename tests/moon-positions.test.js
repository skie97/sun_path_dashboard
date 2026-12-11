// Reference vectors: NASA/JPL Horizons, planet-centred, ecliptic J2000, geometric, km,
// fetched 2026-12-11. The map only uses each moon's direction in the ecliptic plane.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonOffsets, MOON_NAMES } from '../src/solar-system/moon-positions.js';

const HORIZONS = {
  Moon: { '2027-01-01T00:00:00Z': [-355841.6, -160177.5, -31491.1], '2028-06-01T00:00:00Z': [-362887.7, 66118.1, -27627.7] },
  Io: { '2027-01-01T00:00:00Z': [36209.5, 421045.1, 15783.5], '2028-06-01T00:00:00Z': [-413647.5, 87253.7, -3077.1] },
  Callisto: { '2027-01-01T00:00:00Z': [1373325.0, 1269818.9, 58241.9], '2028-06-01T00:00:00Z': [1533241.2, 1069654.7, 53910.0] },
  Titan: { '2027-01-01T00:00:00Z': [572997.9, -958038.5, 436974.5], '2028-06-01T00:00:00Z': [-141427.5, 1092823.8, -549162.4] },
  Titania: { '2027-01-01T00:00:00Z': [424538.2, -96555.8, -25504.1], '2028-06-01T00:00:00Z': [-345100.1, 38823.2, -263477.1] },
  Triton: { '2027-01-01T00:00:00Z': [-157837.8, 158782.7, 275135.2], '2028-06-01T00:00:00Z': [-199438.7, 113798.8, 270371.6] },
};

// Outside the fits' 2025–2028 window, for how the fitted moons age.
const HORIZONS_LONG_TERM = {
  Titan: { '2024-01-01T00:00:00Z': [923602.4, 639181.2, -421658.1], '2030-01-01T00:00:00Z': [-1140928.4, -400565.6, 319870.5], '2032-01-01T00:00:00Z': [-781278.3, 893928.1, -382239.3], '2036-01-01T00:00:00Z': [1169449.6, -201849.4, -13419.4] },
  Titania: { '2024-01-01T00:00:00Z': [307077.9, -107752, -289704.8], '2030-01-01T00:00:00Z': [354407.2, -42481.2, 251779.7], '2032-01-01T00:00:00Z': [20954.2, 55800.7, 433077.2], '2036-01-01T00:00:00Z': [-378753.9, 109114.2, 188488.8] },
  Triton: { '2024-01-01T00:00:00Z': [149430.3, -167250.8, -274921.8], '2030-01-01T00:00:00Z': [165962.9, -150215.3, -275271.8], '2032-01-01T00:00:00Z': [-207405.4, -279551.4, -68610.9], '2036-01-01T00:00:00Z': [291859.5, 169547.5, -109200.1] },
};

const bearing = (x, y) => Math.atan2(y, x) * 180 / Math.PI;
const angleBetween = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const bearingError = (name, iso, references = HORIZONS) => {
  const moon = moonOffsets(Date.parse(iso)).find(m => m.name === name);
  const [x, y] = references[name][iso];
  return angleBetween(bearing(moon.x, moon.y), bearing(x, y));
};

test('should_list_the_eight_moons_the_python_dashboard_shows_with_their_planets', () => {
  const moons = moonOffsets(Date.parse('2027-01-01T00:00:00Z'));
  assert.deepEqual(moons.map(m => m.name), MOON_NAMES);
  assert.deepEqual(moons.map(m => m.host), ['Earth', 'Jupiter', 'Jupiter', 'Jupiter', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']);
});

test('should_point_the_moon_and_galilean_moons_within_1_degree_of_horizons', () => {
  for (const name of ['Moon', 'Io', 'Callisto']) {
    for (const iso of Object.keys(HORIZONS[name])) {
      const error = bearingError(name, iso);
      assert.ok(error < 1, `${name} ${iso}: ${error.toFixed(2)}°`);
    }
  }
});

test('should_point_the_fitted_moons_within_0_1_degrees_inside_their_2025_to_2028_fit', () => {
  for (const name of ['Titan', 'Titania', 'Triton']) {
    for (const iso of Object.keys(HORIZONS[name])) {
      const error = bearingError(name, iso);
      assert.ok(error < 0.1, `${name} ${iso}: ${error.toFixed(2)}°`);
    }
  }
});

test('should_keep_titan_and_titania_within_half_a_degree_until_2036', () => {
  for (const name of ['Titan', 'Titania']) {
    for (const iso of Object.keys(HORIZONS_LONG_TERM[name])) {
      const error = bearingError(name, iso, HORIZONS_LONG_TERM);
      assert.ok(error < 0.5, `${name} ${iso}: ${error.toFixed(2)}°`);
    }
  }
});

test('should_keep_triton_within_2_degrees_until_2036_though_its_error_grows', () => {
  // Triton's tilted, retrograde orbit precesses, which a fixed fit does not follow:
  // measured 0.0° in 2030, 0.7° in 2032 and 1.4° in 2036.
  for (const iso of Object.keys(HORIZONS_LONG_TERM.Triton)) {
    const error = bearingError('Triton', iso, HORIZONS_LONG_TERM);
    assert.ok(error < 2, `Triton ${iso}: ${error.toFixed(2)}°`);
  }
});

test('should_give_the_moon_a_distance_from_earth_in_kilometres', () => {
  const moon = moonOffsets(Date.parse('2027-01-01T00:00:00Z')).find(m => m.name === 'Moon');
  const distance = Math.hypot(moon.x, moon.y, moon.z);
  assert.ok(distance > 356000 && distance < 407000, `${distance} km`);
});
