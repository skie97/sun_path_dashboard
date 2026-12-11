/**
 * Local-time arithmetic for an IANA time zone, independent of the browser's own zone
 * (the display's renderer may run in any zone). Instants are epoch milliseconds.
 */

const formatters = {};

/** Milliseconds to add to a UTC instant to get wall-clock time in `tz` (whole seconds). */
export function tzOffset(ms, tz) {
  const formatter = formatters[tz] || (formatters[tz] = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }));
  const p = {};
  for (const part of formatter.formatToParts(new Date(ms))) p[part.type] = part.value;
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}

/** The instant of local midnight that starts the day containing `ms` in `tz`. */
export function localDayStart(ms, tz) {
  const local = new Date(ms + tzOffset(ms, tz));
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  // Two passes: the offset at midnight can differ from the offset at `ms` on DST days.
  const firstGuess = midnight - tzOffset(midnight, tz);
  return midnight - tzOffset(firstGuess, tz);
}

/** Wall-clock fields of `ms` in `tz`, read through the UTC getters of the returned Date. */
export const localDate = (ms, tz) => new Date(ms + tzOffset(ms, tz));

export const pad2 = n => String(n).padStart(2, '0');

/** "HH:MM" in `tz`, or "—" when there is no such time (e.g. no sunrise today). */
export function formatClock(ms, tz) {
  if (ms == null) return '—';
  const local = localDate(ms, tz);
  return pad2(local.getUTCHours()) + ':' + pad2(local.getUTCMinutes());
}

/** "Hh MMm" for a number of minutes, rounded to the nearest minute. */
export function formatDuration(minutes) {
  const rounded = Math.round(minutes);
  return Math.floor(rounded / 60) + 'h ' + pad2(rounded % 60) + 'm';
}
