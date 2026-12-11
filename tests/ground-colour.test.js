// The page paints its background in the view's ground colour, so a window that is not 3:4
// shows bars that match the drawing instead of white bars around the night view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';
import { renderSunPath, sunPathGround } from '../src/sun-path/sun-path-view.js';
import { renderSolarSystem, solarSystemGround } from '../src/solar-system/solar-system-view.js';

const groundOf = svg => svg.match(/<rect width="1200" height="1600" fill="([^"]+)"/)[1];
const NOON = Date.parse('2026-06-21T04:00:00Z');

for (const palette of ['pure', 'device']) {
  const config = readConfig(new URLSearchParams(`?palette=${palette}`), {});

  test(`should_report_the_sun_path_ground_it_draws_with_the_${palette}_palette`, () => {
    assert.equal(sunPathGround(config), groundOf(renderSunPath(config, NOON)));
  });

  test(`should_report_the_solar_system_ground_it_draws_with_the_${palette}_palette`, () => {
    assert.equal(solarSystemGround(config), groundOf(renderSolarSystem(config, NOON)));
  });
}
