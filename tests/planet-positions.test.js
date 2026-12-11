// Reference values are from the Python dashboard's preview image for 2026-11-17 16:15 UTC
// (skie97/solar_system_dashboard, assets/dashboard-preview.png), printed to 2–3 decimals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeSolarSystem, orbitGuide, semiMajorAxis, PLANET_NAMES } from '../src/solar-system/planet-positions.js';

const PREVIEW_INSTANT = Date.parse('2026-11-17T16:15:00Z');
const PREVIEW_DISTANCES_FROM_SUN = {
  Mercury: 0.32, Venus: 0.72, Earth: 0.99, Mars: 1.61, Jupiter: 5.32, Saturn: 9.42, Uranus: 19.43, Neptune: 29.88,
};

test('should_list_the_eight_planets_in_order_from_the_sun', () => {
  const { planets } = describeSolarSystem(PREVIEW_INSTANT);
  assert.deepEqual(planets.map(p => p.name), ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']);
  assert.deepEqual(PLANET_NAMES, planets.map(p => p.name));
});

test('should_match_the_python_dashboard_distances_from_the_sun', () => {
  for (const planet of describeSolarSystem(PREVIEW_INSTANT).planets) {
    const expected = PREVIEW_DISTANCES_FROM_SUN[planet.name];
    // The Python version used approximate orbital elements; ±0.01 AU covers that and rounding.
    assert.ok(Math.abs(planet.distanceFromSun - expected) <= 0.01, `${planet.name}: ${planet.distanceFromSun} vs ${expected}`);
  }
});

test('should_find_venus_nearest_to_earth_as_in_the_python_dashboard', () => {
  const { nearestToEarth } = describeSolarSystem(PREVIEW_INSTANT);
  assert.equal(nearestToEarth.name, 'Venus');
  assert.ok(Math.abs(nearestToEarth.distanceFromEarth - 0.343) <= 0.003, `${nearestToEarth.distanceFromEarth}`);
});

test('should_never_pick_earth_as_the_nearest_planet_to_earth', () => {
  for (let year = 2000; year < 2060; year += 3) {
    assert.notEqual(describeSolarSystem(Date.UTC(year, 0, 1)).nearestToEarth.name, 'Earth');
  }
});

test('should_report_earth_at_zero_distance_from_itself', () => {
  const earth = describeSolarSystem(PREVIEW_INSTANT).planets.find(p => p.name === 'Earth');
  assert.equal(earth.distanceFromEarth, 0);
});

test('should_use_ecliptic_coordinates_so_earth_lies_in_the_xy_plane', () => {
  // In equatorial coordinates Earth would be up to 0.4 AU out of the plane.
  const earth = describeSolarSystem(PREVIEW_INSTANT).planets.find(p => p.name === 'Earth');
  assert.ok(Math.abs(earth.z) < 1e-4, `z = ${earth.z}`);
});

test('should_put_earth_opposite_the_sun_in_the_sky', () => {
  // On 17 November the sun appears at ecliptic longitude about 235°, so Earth is at about 55°.
  const earth = describeSolarSystem(PREVIEW_INSTANT).planets.find(p => p.name === 'Earth');
  assert.ok(Math.abs(earth.longitude - 55.5) < 1, `longitude ${earth.longitude}`);
});

test('should_give_longitudes_between_0_and_360', () => {
  for (const planet of describeSolarSystem(Date.UTC(2030, 5, 1)).planets) {
    assert.ok(planet.longitude >= 0 && planet.longitude < 360, `${planet.name}: ${planet.longitude}`);
  }
});

test('should_give_semi_major_axes_from_the_orbital_periods', () => {
  assert.ok(Math.abs(semiMajorAxis('Earth') - 1) < 0.001);
  assert.ok(Math.abs(semiMajorAxis('Jupiter') - 5.20) < 0.01);
  assert.ok(Math.abs(semiMajorAxis('Neptune') - 30.07) < 0.05);
});

test('should_trace_one_whole_orbit_for_the_orbit_guide', () => {
  const points = orbitGuide('Mars', PREVIEW_INSTANT, 60);
  assert.equal(points.length, 60);
  // Mars ranges from 1.38 AU (perihelion) to 1.67 AU (aphelion); a full orbit reaches both.
  const distances = points.map(p => Math.hypot(p.x, p.y, p.z));
  assert.ok(Math.min(...distances) < 1.39 && Math.max(...distances) > 1.66);
});

test('should_include_the_planets_current_position_in_its_orbit_guide', () => {
  const [first] = orbitGuide('Venus', PREVIEW_INSTANT, 40);
  const venus = describeSolarSystem(PREVIEW_INSTANT).planets.find(p => p.name === 'Venus');
  assert.ok(Math.hypot(first.x - venus.x, first.y - venus.y, first.z - venus.z) < 1e-9);
});
