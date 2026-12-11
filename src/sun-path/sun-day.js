/**
 * Everything about the sun over one local day at a place, facing a wall.
 *
 * Event times (dawn, sunrise, solar noon, sunset, dusk) are exact searches by
 * astronomy-engine and always fall inside the local day; an event that does not happen
 * that day (polar day or night) is null. Durations (daylight, sun on the wall) come from
 * sampling the sun once a minute from local midnight.
 */
import * as Astronomy from '../../vendor/astronomy.js';
import { sunPosition, DEGREES } from './sun-position.js';
import { localDayStart } from '../shared/time-zone.js';

/** Civil dawn and dusk: the sun's centre 6° below the horizon (geometric). */
export const CIVIL_TWILIGHT_ALTITUDE = -6;
/**
 * Geometric altitude of the sun's centre at sunrise and sunset: 34′ of horizon refraction
 * plus the sun's 16′ radius, as astronomy-engine's SearchRiseSet uses. The sun counts as
 * up above this, so daylight durations agree with the sunrise and sunset times shown.
 */
export const SUNRISE_GEOMETRIC_ALTITUDE = -0.833;

/** True when any part of the sun is visible above the horizon. */
export const isSunUp = position => position.geometricAltitude > SUNRISE_GEOMETRIC_ALTITUDE;

/**
 * The altitude to show people: apparent when the sun is up, geometric when it is down,
 * because refraction cannot be seen below the horizon.
 */
export const displayedAltitude = position => (isSunUp(position) ? position.altitude : position.geometricAltitude);

const MINUTE = 60000;

/** True when an azimuth lies in front of a wall facing `facing` degrees. */
export const isInFrontOfWall = (azimuth, facing) => Math.cos((azimuth - facing) * DEGREES) > 0;

/**
 * @param {{lat: number, lon: number, facing: number, tz: string}} place
 * @param {number} instant  any moment in the local day (epoch ms)
 * @returns {{
 *   dayStart: number, dayMinutes: number,
 *   samples: Array<{altitude, geometricAltitude, azimuth, declination}>,
 *   dawn: number|null, sunrise: number|null, sunset: number|null, dusk: number|null,
 *   noon: number, noonAltitude: number, noonAzimuth: number, noonDeclination: number,
 *   daylightMinutes: number, wallMinutes: number, wallWindows: Array<[number, number]>,
 *   sunriseAzimuth: number|null, sunsetAzimuth: number|null }}
 *   samples[i] is the sun at dayStart + i minutes, for i = 0..dayMinutes.
 *   wallWindows are [start, end) minute indexes from dayStart.
 */
export function describeSunDay(place, instant) {
  const { facing, tz } = place;
  const dayStart = localDayStart(instant, tz);
  // 23 h or 25 h on days when the clocks change.
  const dayMinutes = Math.round((localDayStart(dayStart + 30 * 3600000, tz) - dayStart) / MINUTE);

  const observer = new Astronomy.Observer(place.lat, place.lon, 0);
  const start = new Date(dayStart), limitDays = dayMinutes / 1440;
  const toInstant = time => (time ? time.date.getTime() : null);
  const sunrise = toInstant(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, start, limitDays));
  const sunset = toInstant(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, start, limitDays));
  const dawn = toInstant(Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, +1, start, limitDays, CIVIL_TWILIGHT_ALTITUDE));
  const dusk = toInstant(Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, start, limitDays, CIVIL_TWILIGHT_ALTITUDE));
  // Solar noon is the sun crossing the meridian (hour angle 0), which happens once a day.
  const noon = toInstant(Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, start, +1).time);
  const atNoon = sunPosition(place, noon);

  const samples = [];
  for (let i = 0; i <= dayMinutes; i++) samples.push(sunPosition(place, dayStart + i * MINUTE));

  let daylightMinutes = 0, wallMinutes = 0, windowStart = null;
  const wallWindows = [];
  for (let i = 0; i < dayMinutes; i++) {
    const up = isSunUp(samples[i]);
    if (up) daylightMinutes++;
    if (up && isInFrontOfWall(samples[i].azimuth, facing)) {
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
    dawn, sunrise, sunset, dusk,
    noon, noonAltitude: displayedAltitude(atNoon), noonAzimuth: atNoon.azimuth, noonDeclination: atNoon.declination,
    daylightMinutes, wallMinutes, wallWindows,
    sunriseAzimuth: sunrise == null ? null : sunPosition(place, sunrise).azimuth,
    sunsetAzimuth: sunset == null ? null : sunPosition(place, sunset).azimuth,
  };
}
