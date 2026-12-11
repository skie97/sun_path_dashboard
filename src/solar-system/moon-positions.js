/**
 * Where eight large moons are relative to their planets, ported from the Python
 * dashboard's moons.py. Offsets are planet-centred, in km, in the J2000 ecliptic frame.
 *
 * The Moon and Jupiter's four large moons come from astronomy-engine. Titan, Titania and
 * Triton use two-harmonic fits to JPL Horizons vectors (2025–2028) from moons.py. Measured
 * against Horizons, their in-plane direction is within 0.1° inside that window; through
 * 2036 Titan and Titania stay within 0.5° and Triton within 1.4°, growing because its
 * orbit precesses. The map uses only each moon's direction in the ecliptic plane.
 */
import * as Astronomy from '../../vendor/astronomy.js';
import { KM_PER_AU } from './planet-positions.js';

export const MOON_NAMES = Object.freeze(['Moon', 'Io', 'Europa', 'Ganymede', 'Callisto', 'Titan', 'Titania', 'Triton']);

const EQUATORIAL_TO_ECLIPTIC = Astronomy.Rotation_EQJ_ECL();
const DAY = 86400000;
const FIT_EPOCH = Date.UTC(2027, 0, 1);

/**
 * From moons.py HORIZONS_FITS: host planet, period (days), and the constant, cos t, sin t,
 * cos 2t and sin 2t coefficients of x, y and z (km), with t the orbital phase since FIT_EPOCH.
 */
const HORIZONS_FITS = Object.freeze({
  Titan: ['Saturn', 15.9454568, [[-51446, 11154, -633], [629718, -954342, 429385], [1041031, 519643, -371474], [-4941, -14713, 8078], [16807, -5123, 971]]],
  Titania: ['Uranus', 8.705868, [[-194, 183, 1006], [424601, -96706, -26476], [-38687, -51732, -431473], [122, 18, 318], [308, -83, -112]]],
  Triton: ['Neptune', 5.8768433, [[6, -40, -54], [-157840, 158832, 275160], [256527, 244975, 5745], [-24, 13, 6], [14, 15, 10]]],
});

const toKilometres = ({ x, y, z }) => ({ x: x * KM_PER_AU, y: y * KM_PER_AU, z: z * KM_PER_AU });

/**
 * @param {number} instant  epoch ms
 * @returns {Array<{name: string, host: string, x: number, y: number, z: number}>}  in MOON_NAMES order
 */
export function moonOffsets(instant) {
  const time = Astronomy.MakeTime(new Date(instant));
  const offsets = [{ name: 'Moon', host: 'Earth', ...toKilometres(Astronomy.RotateVector(EQUATORIAL_TO_ECLIPTIC, Astronomy.GeoMoon(time))) }];

  const jovian = Astronomy.JupiterMoons(time);
  for (const name of ['Io', 'Europa', 'Ganymede', 'Callisto']) {
    offsets.push({ name, host: 'Jupiter', ...toKilometres(Astronomy.RotateState(EQUATORIAL_TO_ECLIPTIC, jovian[name.toLowerCase()])) });
  }

  const elapsedDays = (instant - FIT_EPOCH) / DAY;
  for (const [name, [host, period, coefficients]] of Object.entries(HORIZONS_FITS)) {
    // ((elapsed % period) + period) % period keeps the phase positive before the epoch too.
    const phase = 2 * Math.PI * (((elapsedDays % period) + period) % period) / period;
    const terms = [1, Math.cos(phase), Math.sin(phase), Math.cos(2 * phase), Math.sin(2 * phase)];
    const [x, y, z] = [0, 1, 2].map(axis => coefficients.reduce((sum, row, k) => sum + row[axis] * terms[k], 0));
    offsets.push({ name, host, x, y, z });
  }
  return offsets;
}
