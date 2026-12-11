/**
 * Where the largest real asteroids are, from JPL orbital elements (asteroid-orbits.js).
 *
 * Each orbit is a fixed Kepler ellipse around the sun (two-body motion). That ignores the
 * planets' pull, so positions drift from reality by about 0.005 AU a year (Ceres: 0.014 AU
 * after three years): under a pixel on the map for a few years. Refresh the elements with
 * tools/fetch-asteroid-orbits.js.
 *
 * Positions are heliocentric, in AU, in the J2000 ecliptic frame, like planet-positions.js.
 */
import { ASTEROID_ORBITS, ORBIT_EPOCH_JULIAN_DATE } from './asteroid-orbits.js';

const DEGREES = Math.PI / 180;
const UNIX_EPOCH_JULIAN_DATE = 2440587.5;

/** Orbits with the rotation to the ecliptic frame worked out once, at load. */
const ORBITS = ASTEROID_ORBITS.map(([name, group, a, e, inclination, node, perihelion, meanAnomaly, meanMotion, diameter]) => {
  const cosNode = Math.cos(node * DEGREES), sinNode = Math.sin(node * DEGREES);
  const cosArgument = Math.cos(perihelion * DEGREES), sinArgument = Math.sin(perihelion * DEGREES);
  const cosInclination = Math.cos(inclination * DEGREES), sinInclination = Math.sin(inclination * DEGREES);
  return {
    name, group, diameter, a, e,
    semiMinorAxis: a * Math.sqrt(1 - e * e),
    meanAnomalyAtEpoch: meanAnomaly * DEGREES,
    meanMotionPerDay: meanMotion * DEGREES,
    // Columns of the orbital-plane → ecliptic rotation (perihelion direction P, and Q 90° ahead).
    P: [cosNode * cosArgument - sinNode * sinArgument * cosInclination, sinNode * cosArgument + cosNode * sinArgument * cosInclination, sinArgument * sinInclination],
    Q: [-cosNode * sinArgument - sinNode * cosArgument * cosInclination, -sinNode * sinArgument + cosNode * cosArgument * cosInclination, cosArgument * sinInclination],
  };
});

/** Eccentric anomaly from mean anomaly (Kepler's equation), by Newton's method. */
function eccentricAnomaly(meanAnomaly, e) {
  let E = meanAnomaly;
  for (let step = 0; step < 20; step++) {
    const correction = (E - e * Math.sin(E) - meanAnomaly) / (1 - e * Math.cos(E));
    E -= correction;
    if (Math.abs(correction) < 1e-12) break;
  }
  return E;
}

/**
 * @param {number} instant  epoch ms. Treated as TDB: the ~70 s difference from UTC moves
 *                          an asteroid by far less than a pixel.
 * @returns {Array<{name: string, group: 'belt' | 'trojan', diameter: number, x: number, y: number, z: number}>}
 *   diameter in km; largest first within each group
 */
export function asteroidPositions(instant) {
  const daysSinceEpoch = instant / 86400000 + UNIX_EPOCH_JULIAN_DATE - ORBIT_EPOCH_JULIAN_DATE;
  return ORBITS.map(orbit => {
    const E = eccentricAnomaly(orbit.meanAnomalyAtEpoch + orbit.meanMotionPerDay * daysSinceEpoch, orbit.e);
    const alongPerihelion = orbit.a * (Math.cos(E) - orbit.e), across = orbit.semiMinorAxis * Math.sin(E);
    return {
      name: orbit.name, group: orbit.group, diameter: orbit.diameter,
      x: orbit.P[0] * alongPerihelion + orbit.Q[0] * across,
      y: orbit.P[1] * alongPerihelion + orbit.Q[1] * across,
      z: orbit.P[2] * alongPerihelion + orbit.Q[2] * across,
    };
  });
}
