/**
 * Everything about the sun over one local day at a place, facing a wall.
 *
 * The day is sampled once a minute from local midnight; event times are interpolated
 * between samples, so they are accurate to about a minute. Any event that does not
 * happen that day (polar day or night) is null.
 */
import { sunAt, D2R } from './solar-position.js';
import { localDayStart } from '../shared/time-zone.js';

/** Sunrise and sunset: the sun's centre 0.833° below the horizon (refraction + radius). */
export const HORIZON_ALTITUDE = -0.833;
/** Civil dawn and dusk. */
export const CIVIL_TWILIGHT_ALTITUDE = -6;

/** True when an azimuth lies in front of a wall facing `facing` degrees. */
export const isInFrontOfWall = (azimuth, facing) => Math.cos((azimuth - facing) * D2R) > 0;

/**
 * @param {{lat: number, lon: number, facing: number, tz: string}} place
 * @param {number} instant  any moment in the local day (epoch ms)
 * @returns {{
 *   dayStart: number, dayMinutes: number, samples: Array<{alt, app, az, decl}>,
 *   dawn: number|null, sunrise: number|null, sunset: number|null, dusk: number|null,
 *   noonIndex: number, noon: number, noonAltitude: number,
 *   daylightMinutes: number, wallMinutes: number, wallWindows: Array<[number, number]>,
 *   sunriseAzimuth: number|null, sunsetAzimuth: number|null }}
 *   wallWindows are [start, end) minute indexes from dayStart.
 */
export function describeSunDay(place, instant) {
  const { lat, lon, facing, tz } = place;
  const dayStart = localDayStart(instant, tz);
  // An hour beyond the longest (25 h) day so crossings near midnight can be interpolated.
  const samples = [];
  for (let i = 0; i <= 24 * 60 + 60; i++) samples.push(sunAt(dayStart + i * 60000, lat, lon));
  const dayMinutes = Math.round((localDayStart(dayStart + 30 * 3600000, tz) - dayStart) / 60000);

  const crossing = (level, rising) => {
    for (let i = 0; i < dayMinutes; i++) {
      const a = samples[i].alt, b = samples[i + 1].alt;
      if (rising ? (a < level && b >= level) : (a >= level && b < level)) return dayStart + (i + (level - a) / (b - a)) * 60000;
    }
    return null;
  };
  const sunrise = crossing(HORIZON_ALTITUDE, true), sunset = crossing(HORIZON_ALTITUDE, false);

  let noonIndex = 0;
  for (let i = 1; i < dayMinutes; i++) if (samples[i].alt > samples[noonIndex].alt) noonIndex = i;

  let daylightMinutes = 0, wallMinutes = 0, windowStart = null;
  const wallWindows = [];
  for (let i = 0; i < dayMinutes; i++) {
    const up = samples[i].alt > HORIZON_ALTITUDE;
    if (up) daylightMinutes++;
    if (up && isInFrontOfWall(samples[i].az, facing)) {
      wallMinutes++;
      if (windowStart == null) windowStart = i;
    } else if (windowStart != null) {
      wallWindows.push([windowStart, i]);
      windowStart = null;
    }
  }
  if (windowStart != null) wallWindows.push([windowStart, dayMinutes]);

  return {
    dayStart, dayMinutes, samples,
    dawn: crossing(CIVIL_TWILIGHT_ALTITUDE, true), sunrise, sunset, dusk: crossing(CIVIL_TWILIGHT_ALTITUDE, false),
    noonIndex, noon: dayStart + noonIndex * 60000, noonAltitude: samples[noonIndex].app,
    daylightMinutes, wallMinutes, wallWindows,
    sunriseAzimuth: sunrise ? sunAt(sunrise, lat, lon).az : null,
    sunsetAzimuth: sunset ? sunAt(sunset, lat, lon).az : null,
  };
}
