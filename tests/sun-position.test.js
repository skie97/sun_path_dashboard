import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunPosition, idealisedSunPosition } from '../src/sun-path/sun-position.js';

const SINGAPORE = { lat: 1.3370084183047615, lon: 103.95550773799906 };

test('should_place_the_sun_high_and_north_at_singapore_noon_in_june', () => {
  const sun = sunPosition(SINGAPORE, Date.parse('2026-06-21T05:06:00Z'));
  assert.ok(Math.abs(sun.altitude - 67.9) < 0.1, `altitude ${sun.altitude}`);
  assert.ok(Math.abs(sun.azimuth) < 2 || Math.abs(sun.azimuth - 360) < 2, `azimuth ${sun.azimuth}`);
  assert.ok(Math.abs(sun.declination - 23.44) < 0.05, `declination ${sun.declination}`);
});

test('should_put_the_sun_below_the_horizon_at_singapore_midnight', () => {
  assert.ok(sunPosition(SINGAPORE, Date.parse('2026-06-20T17:00:00Z')).altitude < -40);
});

test('should_include_refraction_so_the_sun_appears_up_at_geometric_sunrise', () => {
  // Refraction lifts the sun by about 0.5° at the horizon.
  const geometricHorizon = idealisedSunPosition(0, 0, 90 - 1e-9);
  assert.ok(geometricHorizon.altitude > 0.4 && geometricHorizon.altitude < 0.7, `altitude ${geometricHorizon.altitude}`);
});

test('should_put_the_equinox_sun_due_east_at_six_hours_before_noon', () => {
  const sun = idealisedSunPosition(SINGAPORE.lat, 0, -90);
  assert.ok(Math.abs(sun.azimuth - 90) < 0.1, `azimuth ${sun.azimuth}`);
});

test('should_culminate_due_south_for_a_northern_observer', () => {
  const sun = idealisedSunPosition(51.5, 0, 0);
  assert.ok(Math.abs(sun.azimuth - 180) < 1e-9);
  assert.ok(Math.abs(sun.altitude - 38.5) < 0.05);
});
