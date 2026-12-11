/**
 * Dashboard settings: the only place untrusted input (URL parameters, saved settings) enters.
 *
 * readConfig always returns a usable Config: unreadable values fall back to the defaults,
 * so code past this point can trust every field. URL parameters win over saved settings.
 *
 * Config: { lat, lon, facing (0–360), tz (IANA name), t (fixed time text or ''),
 *           palette ('pure' | 'device'), rotate (0 | 90 | 180 | 270),
 *           view ('auto' | 'sun-path' | 'solar-system'), moons (boolean, solar-system moon dots) }
 */
import { tzOffset } from './shared/time-zone.js';
import { PALETTES } from './shared/palette.js';

export const DEFAULTS = Object.freeze({
  lat: 1.3370084183047615,
  lon: 103.95550773799906,
  facing: 336,
  tz: 'Asia/Singapore',
  t: '',
});

/** localStorage key for settings saved from the in-page settings panel. */
export const SAVED_SETTINGS_KEY = 'sunpath-cfg';

const ROTATIONS = [0, 90, 180, 270];

/** Which dashboard to draw; 'auto' picks by time of day (dashboard-schedule.js). */
export const VIEWS = Object.freeze(['auto', 'sun-path', 'solar-system']);

const numberOr = (value, fallback) =>
  (value === null || value === undefined || value === '' || !isFinite(+value)) ? fallback : +value;

/** True when Intl knows the IANA zone name; every time-zone function relies on this. */
export function isKnownTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false; // RangeError: unknown zone
  }
}

/**
 * @param {URLSearchParams} query
 * @param {Record<string, string>} saved  settings saved by the panel (may be empty)
 */
export function readConfig(query, saved) {
  const facing = numberOr(query.get('facing'), numberOr(saved.facing, DEFAULTS.facing));
  const rotate = +query.get('rotate');
  const tz = query.get('tz') || saved.tz || DEFAULTS.tz;
  const view = query.get('view') || saved.view;
  // moons=1 turns the layer on and moons=0 off; saved settings apply when the URL is silent.
  const moons = query.has('moons') ? query.get('moons') === '1' : saved.moons === true;
  return {
    lat: numberOr(query.get('lat'), numberOr(saved.lat, DEFAULTS.lat)),
    lon: numberOr(query.get('lon'), numberOr(saved.lon, DEFAULTS.lon)),
    facing: ((facing % 360) + 360) % 360,
    tz: isKnownTimeZone(tz) ? tz : DEFAULTS.tz,
    t: query.get('t') || saved.t || '',
    palette: Object.hasOwn(PALETTES, query.get('palette') ?? '') ? query.get('palette') : 'pure',
    rotate: ROTATIONS.includes(rotate) ? rotate : 0,
    view: VIEWS.includes(view) ? view : 'auto',
    moons,
  };
}

/**
 * The moment to draw, in epoch milliseconds: the fixed time from config.t when it is
 * readable, otherwise clockNow. A fixed time without an offset is read in config.tz.
 */
export function resolveInstant(config, clockNow) {
  if (!config.t) return clockNow;
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(config.t);
  const ms = Date.parse(hasZone ? config.t : config.t + 'Z');
  if (!isFinite(ms)) return clockNow;
  return hasZone ? ms : ms - tzOffset(ms, config.tz);
}
