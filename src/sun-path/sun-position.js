/**
 * Where the sun appears in the sky, from astronomy-engine.
 * Angles in degrees; azimuth clockwise from true north; altitude includes normal
 * atmospheric refraction (what an observer sees).
 */
import * as Astronomy from '../../vendor/astronomy.js';

export const DEGREES = Math.PI / 180;

/**
 * The sun seen from a place at an instant.
 * @param {{lat: number, lon: number}} place
 * @param {number} instant  epoch ms
 * @returns {{altitude: number, geometricAltitude: number, azimuth: number, declination: number}}
 *          altitude is apparent (refracted); geometricAltitude is without refraction, the
 *          quantity astronomy-engine's sunrise and twilight searches use; declination is of date
 */
export function sunPosition(place, instant) {
  const observer = new Astronomy.Observer(place.lat, place.lon, 0);
  const time = Astronomy.MakeTime(new Date(instant));
  const equatorial = Astronomy.Equator(Astronomy.Body.Sun, time, observer, true, true);
  const horizontal = Astronomy.Horizon(time, observer, equatorial.ra, equatorial.dec, 'normal');
  const geometricAltitude = Astronomy.Horizon(time, observer, equatorial.ra, equatorial.dec).altitude;
  return { altitude: horizontal.altitude, geometricAltitude, azimuth: horizontal.azimuth, declination: equatorial.dec };
}

/**
 * The sun's apparent position for a fixed declination and hour angle, ignoring the date.
 * Used for the idealised solstice and equinox tracks, which are not tied to an instant.
 * @param {number} lat  observer latitude
 * @param {number} declination
 * @param {number} hourAngle  degrees, 0 at local solar noon, negative before
 * @returns {{altitude: number, azimuth: number}}
 */
export function idealisedSunPosition(lat, declination, hourAngle) {
  const p = lat * DEGREES, d = declination * DEGREES, h = hourAngle * DEGREES;
  const geometric = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h)) / DEGREES;
  const azimuth = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p)) / DEGREES + 180;
  return {
    altitude: geometric + Astronomy.Refraction('normal', geometric),
    azimuth: ((azimuth % 360) + 360) % 360,
  };
}
