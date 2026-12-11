/**
 * The sun's position from the NOAA solar equations
 * (https://gml.noaa.gov/grad/solcalc/calcdetails.html).
 * Angles in degrees; azimuth clockwise from true north.
 */
// DEBT: replaced by astronomy-engine in step 2 of docs/PLAN-solar-system-view.md.

export const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** Solar declination and equation of time (minutes) at an instant. */
function declinationAndEquationOfTime(ms) {
  const jd = ms / 86400000 + 2440587.5, T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * D2R;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const om = (125.04 - 1934.136 * T) * D2R;
  const lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * D2R;
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = (eps0 + 0.00256 * Math.cos(om)) * D2R;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lam)) * R2D;
  const y = Math.tan(eps / 2) ** 2, L = L0 * D2R;
  const eot = 4 * R2D * (y * Math.sin(2 * L) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L) - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * Mr));
  return { decl, eot };
}

/** Geometric altitude and azimuth for a declination and hour angle (degrees). */
export function altitudeAzimuth(lat, decl, hourAngle) {
  const p = lat * D2R, d = decl * D2R, h = hourAngle * D2R;
  const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h)) * R2D;
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p)) * R2D + 180;
  return { alt, az: ((az % 360) + 360) % 360 };
}

/** Apparent altitude: geometric altitude plus approximate atmospheric refraction. */
export function refract(alt) {
  if (alt < -1.5) return alt;
  return alt + 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R) / 60;
}

/**
 * The sun seen from (lat, lon) at an instant.
 * @returns {{alt: number, app: number, az: number, decl: number}} geometric altitude,
 *          apparent (refracted) altitude, azimuth and declination
 */
export function sunAt(ms, lat, lon) {
  const { decl, eot } = declinationAndEquationOfTime(ms);
  const d = new Date(ms);
  const utcMinutes = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  const trueSolarTime = (((utcMinutes + eot + 4 * lon) % 1440) + 1440) % 1440;
  const g = altitudeAzimuth(lat, decl, trueSolarTime / 4 - 180);
  return { alt: g.alt, app: refract(g.alt), az: g.az, decl };
}
