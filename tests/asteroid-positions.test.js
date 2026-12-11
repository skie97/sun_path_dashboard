// Reference vectors: NASA/JPL Horizons, heliocentric, ecliptic J2000, geometric, fetched 2026-12-11.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asteroidPositions } from '../src/solar-system/asteroid-positions.js';
import { describeSolarSystem } from '../src/solar-system/planet-positions.js';

const HORIZONS = {
  Ceres: {
    '2026-11-17T16:15:00Z': [-0.2218516275849681, 2.625775936467345, 0.1239917632508888],
    '2029-06-01T00:00:00Z': [1.676813089963651, -2.406043971860251, -0.385436559954182],
  },
  Hektor: {
    '2026-11-17T16:15:00Z': [-4.682549884115599, -1.93665460747347, -1.060170021097049],
    '2029-06-01T00:00:00Z': [0.9989127677216206, -5.021634774169141, -1.475399922404083],
  },
};

const separation = (asteroid, [x, y, z]) => Math.hypot(asteroid.x - x, asteroid.y - y, asteroid.z - z);
const find = (instant, name) => asteroidPositions(instant).find(a => a.name === name);

test('should_place_ceres_within_0_002_au_of_horizons_near_the_orbit_epoch', () => {
  const iso = '2026-11-17T16:15:00Z';
  const error = separation(find(Date.parse(iso), 'Ceres'), HORIZONS.Ceres[iso]);
  assert.ok(error < 0.002, `${error} AU`);
});

test('should_place_hektor_within_0_005_au_of_horizons_near_the_orbit_epoch', () => {
  const iso = '2026-11-17T16:15:00Z';
  const error = separation(find(Date.parse(iso), 'Hektor'), HORIZONS.Hektor[iso]);
  assert.ok(error < 0.005, `${error} AU`);
});

test('should_stay_within_a_pixel_scale_error_three_years_after_the_orbit_epoch', () => {
  // About 0.05 AU is under a pixel at the belt on the square-root map (≈ 86 px per √AU).
  const iso = '2029-06-01T00:00:00Z';
  for (const name of ['Ceres', 'Hektor']) {
    const error = separation(find(Date.parse(iso), name), HORIZONS[name][iso]);
    assert.ok(error < 0.05, `${name}: ${error} AU`);
  }
});

test('should_include_300_belt_asteroids_and_60_jupiter_trojans', () => {
  const asteroids = asteroidPositions(Date.parse('2027-01-01T00:00:00Z'));
  assert.equal(asteroids.filter(a => a.group === 'belt').length, 300);
  assert.equal(asteroids.filter(a => a.group === 'trojan').length, 60);
});

test('should_keep_belt_asteroids_between_mars_and_jupiter', () => {
  for (const asteroid of asteroidPositions(Date.parse('2027-01-01T00:00:00Z')).filter(a => a.group === 'belt')) {
    const distance = Math.hypot(asteroid.x, asteroid.y, asteroid.z);
    // The outer belt includes the Hilda group, whose orbits reach about 4.6 AU (Jupiter: ≥ 4.95).
    assert.ok(distance > 1.6 && distance < 4.9, `${asteroid.name}: ${distance} AU`);
  }
});

test('should_cluster_trojans_about_60_degrees_ahead_of_or_behind_jupiter', () => {
  const instant = Date.parse('2027-01-01T00:00:00Z');
  const jupiter = describeSolarSystem(instant).planets.find(p => p.name === 'Jupiter');
  for (const trojan of asteroidPositions(instant).filter(a => a.group === 'trojan')) {
    const longitude = Math.atan2(trojan.y, trojan.x) * 180 / Math.PI;
    const offset = ((longitude - jupiter.longitude + 540) % 360) - 180; // −180..180
    assert.ok(Math.abs(offset) > 20 && Math.abs(offset) < 110, `${trojan.name}: ${offset.toFixed(1)}° from Jupiter`);
  }
});
