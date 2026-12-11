// Reference values come from the earlier NOAA implementation, which agrees with published
// almanac times (e.g. Singapore 21 June 2026: sunrise 07:00, sunset 19:12) to about a minute.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeSunDay } from '../src/sun-path/sun-day.js';

const SINGAPORE = { lat: 1.3370084183047615, lon: 103.95550773799906, facing: 336, tz: 'Asia/Singapore' };
const LONDON = { lat: 51.5, lon: -0.12, facing: 180, tz: 'Europe/London' };
const TROMSO = { lat: 69.65, lon: 18.96, facing: 90, tz: 'Europe/Oslo' };

const MINUTE = 60000;
const assertNear = (actual, expectedIso, toleranceMinutes = 2) => {
  const expected = Date.parse(expectedIso);
  assert.ok(actual != null, `expected about ${expectedIso}, got null`);
  assert.ok(Math.abs(actual - expected) <= toleranceMinutes * MINUTE,
    `expected ${expectedIso} ± ${toleranceMinutes} min, got ${new Date(actual).toISOString()}`);
};

test('should_find_singapore_midsummer_events_within_two_minutes_of_the_reference', () => {
  const day = describeSunDay(SINGAPORE, Date.UTC(2026, 5, 21, 4));
  assertNear(day.dawn, '2026-06-20T22:37:22Z');
  assertNear(day.sunrise, '2026-06-20T22:59:55Z');
  assertNear(day.noon, '2026-06-21T05:06:00Z');
  assertNear(day.sunset, '2026-06-21T11:11:56Z');
  assertNear(day.dusk, '2026-06-21T11:34:30Z');
  assert.ok(Math.abs(day.noonAltitude - 67.91) < 0.1);
  assert.ok(Math.abs(day.sunriseAzimuth - 66.5) < 0.3);
  assert.ok(Math.abs(day.sunsetAzimuth - 293.5) < 0.3);
  assert.ok(Math.abs(day.noonDeclination - 23.4) < 0.1);
});

test('should_find_london_midsummer_events_within_two_minutes_of_the_reference', () => {
  const day = describeSunDay(LONDON, Date.UTC(2026, 5, 21, 12));
  assertNear(day.sunrise, '2026-06-21T03:43:05Z');
  assertNear(day.sunset, '2026-06-21T20:21:30Z');
  assert.ok(Math.abs(day.daylightMinutes - 998) <= 3);
});

test('should_count_daylight_as_the_time_from_sunrise_to_sunset', () => {
  // Daylight and the sunrise/sunset times are shown side by side, so they must agree.
  for (const [place, instant] of [[LONDON, Date.UTC(2026, 5, 21, 12)], [SINGAPORE, Date.UTC(2026, 5, 21, 4)], [TROMSO, Date.UTC(2026, 2, 1, 11)]]) {
    const day = describeSunDay(place, instant);
    const riseToSet = (day.sunset - day.sunrise) / MINUTE;
    assert.ok(Math.abs(day.daylightMinutes - riseToSet) <= 1, `${place.tz}: daylight ${day.daylightMinutes} vs rise→set ${riseToSet.toFixed(1)}`);
  }
});

test('should_report_events_from_the_sun_crossing_the_horizon_as_exact_instants', () => {
  // Events come from root-finding, not minute sampling, so they are not whole minutes.
  const day = describeSunDay(SINGAPORE, Date.UTC(2026, 5, 21, 4));
  assert.notEqual(day.noon % MINUTE, 0);
});

test('should_measure_a_23_hour_day_when_clocks_go_forward', () => {
  const day = describeSunDay(LONDON, Date.UTC(2026, 2, 29, 12));
  assert.equal(day.dayMinutes, 1380);
  assertNear(day.sunrise, '2026-03-29T05:42:48Z');
  assertNear(day.sunset, '2026-03-29T18:28:39Z');
});

test('should_have_no_sunrise_or_sunset_in_polar_night_but_still_civil_twilight', () => {
  const day = describeSunDay(TROMSO, Date.UTC(2026, 11, 21, 11));
  assert.equal(day.sunrise, null);
  assert.equal(day.sunset, null);
  assertNear(day.dawn, '2026-12-21T08:31:13Z', 3);
  assertNear(day.dusk, '2026-12-21T12:53:11Z', 3);
  assert.equal(day.daylightMinutes, 0);
  assert.deepEqual(day.wallWindows, []);
  // Below the horizon refraction is not observable: report the true depression (reference −3.09°).
  assert.ok(Math.abs(day.noonAltitude - -3.09) < 0.1, `noon altitude ${day.noonAltitude}`);
});

test('should_count_the_whole_day_as_daylight_in_polar_day', () => {
  const day = describeSunDay(TROMSO, Date.UTC(2026, 5, 21, 11));
  assert.equal(day.sunrise, null);
  assert.equal(day.dawn, null);
  assert.equal(day.daylightMinutes, 1440);
  assert.ok(Math.abs(day.wallMinutes - 720) <= 3);
});

test('should_find_the_hours_the_sun_is_in_front_of_the_wall', () => {
  // Reference: one window, 08:13–19:12 local.
  const day = describeSunDay(SINGAPORE, Date.UTC(2026, 5, 21, 4));
  assert.equal(day.wallWindows.length, 1);
  const [start, end] = day.wallWindows[0];
  assert.ok(Math.abs(start - 493) <= 2 && Math.abs(end - 1152) <= 2, `got ${start}–${end}`);
});

test('should_only_report_events_inside_the_local_day', () => {
  const day = describeSunDay(SINGAPORE, Date.UTC(2026, 5, 21, 4));
  for (const event of [day.dawn, day.sunrise, day.noon, day.sunset, day.dusk]) {
    assert.ok(event >= day.dayStart && event < day.dayStart + day.dayMinutes * MINUTE);
  }
});
