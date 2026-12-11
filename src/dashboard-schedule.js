/**
 * Which dashboard the display shows at an instant.
 *
 * With view 'auto': the sun path from civil dawn to civil dusk, the solar system at night.
 * "Between civil dawn and dusk" is tested as "the sun is no more than 6° below the horizon
 * now", which is the same thing and needs no special cases for polar day or night.
 */
import { sunPosition } from './sun-path/sun-position.js';
import { CIVIL_TWILIGHT_ALTITUDE } from './sun-path/sun-day.js';

/**
 * @param {import('./config.js').Config} config
 * @param {number} instant  epoch ms
 * @returns {'sun-path' | 'solar-system'}
 */
export function chooseView(config, instant) {
  if (config.view !== 'auto') return config.view;
  // Geometric altitude, the same measure the dawn and dusk times on the sun path use.
  return sunPosition(config, instant).geometricAltitude >= CIVIL_TWILIGHT_ALTITUDE ? 'sun-path' : 'solar-system';
}
