import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDayStart, formatClock, formatDuration } from '../src/shared/time-zone.js';

test('should_find_local_midnight_in_singapore', () => {
  assert.equal(localDayStart(Date.UTC(2026, 5, 21, 10), 'Asia/Singapore'), Date.UTC(2026, 5, 20, 16));
});

test('should_find_local_midnight_on_a_daylight_saving_day', () => {
  // London switches to BST at 01:00 UTC on 29 March 2026; midnight is still GMT.
  assert.equal(localDayStart(Date.UTC(2026, 2, 29, 12), 'Europe/London'), Date.UTC(2026, 2, 29, 0));
});

test('should_format_clock_time_in_the_given_zone', () => {
  assert.equal(formatClock(Date.UTC(2026, 5, 21, 0, 30), 'Asia/Singapore'), '08:30');
});

test('should_show_a_dash_for_a_missing_time', () => {
  assert.equal(formatClock(null, 'Asia/Singapore'), '—');
});

test('should_format_minutes_as_hours_and_minutes', () => {
  assert.equal(formatDuration(725.4), '12h 05m');
});
