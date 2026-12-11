import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readConfig, resolveInstant } from '../src/config.js';
import { renderSolarSystem } from '../src/solar-system/solar-system-view.js';
import { PALETTES } from '../src/shared/palette.js';

const PREVIEW_INSTANT = Date.parse('2026-11-17T16:15:00Z');
const draw = (search, instant = PREVIEW_INSTANT) => renderSolarSystem(readConfig(new URLSearchParams(search), {}), instant);
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);

test('should_show_the_title_and_header_like_the_python_dashboard', () => {
  const shown = texts(draw('?tz=UTC'));
  assert.ok(shown.includes('Solar System'));
  assert.ok(shown.includes('PLANETARY POSITIONS'));
  assert.ok(shown.includes('Ecliptic north  ·  Square-root distance scale'));
});

test('should_date_the_header_in_the_configured_time_zone', () => {
  // 16:15 UTC on 17 November is already 00:15 on the 18th in Singapore.
  assert.ok(texts(draw('?tz=UTC')).includes('TUE  NOV 17, 2026'));
  assert.ok(texts(draw('?tz=Asia/Singapore')).includes('WED  NOV 18, 2026'));
});

test('should_show_earth_to_sun_distance_in_au_and_kilometres', () => {
  const shown = texts(draw(''));
  assert.ok(shown.includes('EARTH TO SUN'));
  assert.ok(shown.includes('0.989 AU'));
  assert.ok(shown.includes('147.9 million km'));
});

test('should_show_the_nearest_planet_to_earth', () => {
  const shown = texts(draw(''));
  assert.ok(shown.includes('NEAREST PLANET TO EARTH'));
  assert.ok(shown.includes('Venus'));
  assert.ok(shown.includes('0.345 AU away'));
});

test('should_list_each_planets_distance_from_the_sun_in_order', () => {
  const shown = texts(draw(''));
  const strip = shown.slice(shown.indexOf('DISTANCE FROM THE SUN  /  AU') + 1);
  assert.deepEqual(strip, [
    'Mercury', '0.32', 'Venus', '0.72', 'Earth', '0.99', 'Mars', '1.61',
    'Jupiter', '5.32', 'Saturn', '9.42', 'Uranus', '19.43', 'Neptune', '29.88',
  ]);
});

test('should_label_the_planets_and_ceres_on_the_map', () => {
  const shown = texts(draw(''));
  for (const name of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']) {
    assert.ok(shown.filter(t => t === name).length >= 2, `${name} labelled on the map and in the strip`);
  }
  assert.ok(shown.includes('Ceres'));
});

test('should_use_the_chosen_palette_for_the_six_inks_only', () => {
  const pure = draw(''), device = draw('?palette=device');
  assert.match(pure, new RegExp(`<rect width="1200" height="1600" fill="${PALETTES.pure.bk}"`));
  assert.match(device, new RegExp(`<rect width="1200" height="1600" fill="${PALETTES.device.bk}"`));
  // Planet colours are natural colours for the panel to dither, the same in both palettes.
  assert.ok(pure.includes('#2064c0') && device.includes('#2064c0'), 'Earth blue in both');
});

test('should_draw_one_rock_per_visible_asteroid_with_a_stipple_fill', () => {
  const svg = draw('');
  const rocks = svg.match(/<polygon [^>]*fill="url\(#stipple\)"/g) || [];
  assert.ok(rocks.length > 200, `${rocks.length} rocks`);
  assert.match(svg, /<pattern id="stipple"/);
});

test('should_draw_eight_moon_dots_and_say_their_offsets_are_enlarged_when_moons_are_on', () => {
  const withMoons = draw('?moons=1'), without = draw('');
  const moonDots = svg => (svg.match(/<circle [^>]*r="3" fill="#ffffff"\/>/g) || []).length;
  assert.equal(moonDots(withMoons), 8);
  assert.equal(moonDots(without), 0);
  assert.ok(texts(withMoons).includes('Ecliptic north  ·  Square-root distance scale  ·  Moon offsets enlarged'));
});

test('should_only_produce_well_formed_tags', () => {
  const svg = draw('');
  const opened = (svg.match(/<(?!\/)[a-zA-Z][^>]*[^/]>/g) || []).length;
  const closed = (svg.match(/<\/[a-zA-Z]+>/g) || []).length;
  assert.equal(opened, closed);
  assert.ok(!/NaN|undefined/.test(svg), 'no NaN or undefined in the markup');
});

// Regression: reviewed reference drawings. After an intended change, check the difference,
// then regenerate with `node tools/update-golden-svgs.js`.
const golden = JSON.parse(readFileSync(new URL('./fixtures/solar-system-golden.json', import.meta.url), 'utf8'));
for (const [name, { search, svg }] of Object.entries(golden)) {
  test(`should_draw_the_reference_solar_system_for_${name}`, () => {
    const config = readConfig(new URLSearchParams(search), {});
    assert.equal(renderSolarSystem(config, resolveInstant(config, 0)), svg);
  });
}
