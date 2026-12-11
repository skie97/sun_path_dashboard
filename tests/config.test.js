import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig, resolveInstant, DEFAULTS } from '../src/config.js';

const read = (search, saved = {}) => readConfig(new URLSearchParams(search), saved);

test('should_use_defaults_when_nothing_is_set', () => {
  assert.deepEqual(read(''), { ...DEFAULTS, palette: 'pure', rotate: 0, view: 'auto', moons: false });
});

test('should_prefer_url_parameters_over_saved_settings', () => {
  const config = read('?lat=10&tz=Europe/London', { lat: '20', lon: '30', tz: 'Asia/Tokyo' });
  assert.equal(config.lat, 10);
  assert.equal(config.lon, 30);
  assert.equal(config.tz, 'Europe/London');
});

test('should_fall_back_to_the_default_when_a_number_is_invalid', () => {
  assert.equal(read('?lat=abc').lat, DEFAULTS.lat);
  assert.equal(read('?lon=').lon, DEFAULTS.lon);
});

test('should_fall_back_to_the_default_zone_when_the_zone_is_unknown', () => {
  assert.equal(read('?tz=Mars/Olympus').tz, DEFAULTS.tz);
  assert.equal(read('', { tz: 'nowhere' }).tz, DEFAULTS.tz);
});

test('should_normalise_facing_into_0_to_360', () => {
  assert.equal(read('?facing=-90').facing, 270);
  assert.equal(read('?facing=725').facing, 5);
});

test('should_accept_only_quarter_turn_rotations', () => {
  assert.equal(read('?rotate=90').rotate, 90);
  assert.equal(read('?rotate=45').rotate, 0);
});

test('should_accept_only_known_palettes', () => {
  assert.equal(read('?palette=device').palette, 'device');
  assert.equal(read('?palette=neon').palette, 'pure');
});

test('should_choose_the_view_automatically_unless_one_is_named', () => {
  assert.equal(read('').view, 'auto');
  assert.equal(read('?view=solar-system').view, 'solar-system');
  assert.equal(read('?view=sun-path').view, 'sun-path');
  assert.equal(read('?view=moon').view, 'auto');
});

test('should_use_a_saved_view_unless_the_url_names_one', () => {
  assert.equal(read('', { view: 'solar-system' }).view, 'solar-system');
  assert.equal(read('?view=sun-path', { view: 'solar-system' }).view, 'sun-path');
  assert.equal(read('', { view: 'moon' }).view, 'auto');
});

test('should_use_the_clock_when_no_fixed_time_is_set', () => {
  assert.equal(resolveInstant(read(''), 1234567), 1234567);
});

test('should_read_a_fixed_time_without_offset_in_the_configured_zone', () => {
  // 08:30 in Singapore (UTC+8) is 00:30 UTC.
  assert.equal(resolveInstant(read('?t=2026-06-21T08:30'), 0), Date.UTC(2026, 5, 21, 0, 30));
});

test('should_respect_an_explicit_offset_in_a_fixed_time', () => {
  assert.equal(resolveInstant(read('?t=2026-06-21T08:30Z'), 0), Date.UTC(2026, 5, 21, 8, 30));
});

test('should_use_the_clock_when_the_fixed_time_is_unreadable', () => {
  assert.equal(resolveInstant(read('?t=yesterday'), 42), 42);
});

test('should_show_moons_only_when_switched_on', () => {
  assert.equal(read('').moons, false);
  assert.equal(read('?moons=1').moons, true);
  assert.equal(read('?moons=yes').moons, false);
  assert.equal(read('', { moons: true }).moons, true);
  assert.equal(read('?moons=0', { moons: true }).moons, false);
});
