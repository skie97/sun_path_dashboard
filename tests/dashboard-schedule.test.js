// Civil dawn and dusk references (Singapore, 21 June 2026): 06:37:22 and 19:34:30 local,
// from describeSunDay; Tromsø twilight on 21 December: 08:31–12:53 UTC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseView } from '../src/dashboard-schedule.js';
import { readConfig } from '../src/config.js';
import { describeSunDay } from '../src/sun-path/sun-day.js';

const config = search => readConfig(new URLSearchParams(search), {});
const SINGAPORE = config('');
const TROMSO = config('?lat=69.65&lon=18.96&tz=Europe/Oslo');
const MINUTE = 60000;

test('should_show_the_solar_system_before_civil_dawn', () => {
  assert.equal(chooseView(SINGAPORE, Date.parse('2026-06-20T22:30:00Z')), 'solar-system'); // 06:30 local
});

test('should_show_the_sun_path_after_civil_dawn', () => {
  assert.equal(chooseView(SINGAPORE, Date.parse('2026-06-20T22:45:00Z')), 'sun-path'); // 06:45 local
});

test('should_show_the_sun_path_until_civil_dusk_and_the_solar_system_after', () => {
  assert.equal(chooseView(SINGAPORE, Date.parse('2026-06-21T11:30:00Z')), 'sun-path'); // 19:30 local
  assert.equal(chooseView(SINGAPORE, Date.parse('2026-06-21T11:40:00Z')), 'solar-system'); // 19:40 local
});

test('should_switch_within_a_minute_of_the_dawn_and_dusk_shown_on_the_sun_path', () => {
  const day = describeSunDay(SINGAPORE, Date.parse('2026-06-21T04:00:00Z'));
  assert.equal(chooseView(SINGAPORE, day.dawn - MINUTE), 'solar-system');
  assert.equal(chooseView(SINGAPORE, day.dawn + MINUTE), 'sun-path');
  assert.equal(chooseView(SINGAPORE, day.dusk - MINUTE), 'sun-path');
  assert.equal(chooseView(SINGAPORE, day.dusk + MINUTE), 'solar-system');
});

test('should_show_the_sun_path_during_polar_night_twilight_at_midday', () => {
  // The sun never rises, but reaches −3° at noon: civil twilight, so it is "day".
  assert.equal(chooseView(TROMSO, Date.parse('2026-12-21T11:00:00Z')), 'sun-path');
  assert.equal(chooseView(TROMSO, Date.parse('2026-12-21T15:00:00Z')), 'solar-system');
});

test('should_show_the_sun_path_all_night_under_the_midnight_sun', () => {
  assert.equal(chooseView(TROMSO, Date.parse('2026-06-21T22:00:00Z')), 'sun-path'); // local midnight
});

test('should_show_the_named_view_whatever_the_time', () => {
  assert.equal(chooseView(config('?view=solar-system'), Date.parse('2026-06-21T04:00:00Z')), 'solar-system');
  assert.equal(chooseView(config('?view=sun-path'), Date.parse('2026-06-21T16:00:00Z')), 'sun-path');
});
