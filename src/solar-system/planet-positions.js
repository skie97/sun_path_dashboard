/**
 * Where the eight planets are around the sun at an instant, from astronomy-engine.
 *
 * Positions are heliocentric, in AU, in the J2000 ecliptic frame: x towards the March
 * equinox, z towards ecliptic north. This is the frame the solar-system map is drawn in
 * ("ecliptic north" up), and the one the original Python dashboard used.
 * Positions are geometric (where the planet is, not where light shows it).
 */
import * as Astronomy from '../../vendor/astronomy.js';

/** The planets in order from the sun; also the order of the dashboard's distance strip. */
export const PLANET_NAMES = Object.freeze(['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']);

const EQUATORIAL_TO_ECLIPTIC = Astronomy.Rotation_EQJ_ECL();

/**
 * @typedef {{name: string, x: number, y: number, z: number, longitude: number,
 *            distanceFromSun: number, distanceFromEarth: number}} PlanetPosition
 *   longitude: heliocentric ecliptic longitude in degrees, 0 ≤ longitude < 360
 */

/**
 * @param {number} instant  epoch ms
 * @returns {{planets: PlanetPosition[], nearestToEarth: PlanetPosition}}
 *   planets in PLANET_NAMES order; nearestToEarth is never Earth
 */
export function describeSolarSystem(instant) {
  const time = Astronomy.MakeTime(new Date(instant));
  const vectors = PLANET_NAMES.map(name =>
    Astronomy.RotateVector(EQUATORIAL_TO_ECLIPTIC, Astronomy.HelioVector(Astronomy.Body[name], time)));
  const earth = vectors[PLANET_NAMES.indexOf('Earth')];

  const planets = PLANET_NAMES.map((name, i) => {
    const { x, y, z } = vectors[i];
    const longitude = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    return {
      name, x, y, z, longitude,
      distanceFromSun: Math.hypot(x, y, z),
      distanceFromEarth: Math.hypot(x - earth.x, y - earth.y, z - earth.z),
    };
  });

  const nearestToEarth = planets
    .filter(planet => planet.name !== 'Earth')
    .reduce((nearest, planet) => (planet.distanceFromEarth < nearest.distanceFromEarth ? planet : nearest));

  return { planets, nearestToEarth };
}
