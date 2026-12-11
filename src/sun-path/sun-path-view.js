/**
 * The sun-path dashboard: a top-down polar sky chart turned so the wall's facing direction
 * is at the top, with today's sun track, solstice and equinox tracks, the sun now, and
 * daylight statistics below. White ground (the palette's black and white are swapped).
 */
import { PALETTES } from '../shared/palette.js';
import { text, seededRandom } from '../shared/svg.js';
import { localDate, pad2, formatClock, formatDuration } from '../shared/time-zone.js';
import { sunPosition, idealisedSunPosition, DEGREES } from './sun-position.js';
import { describeSunDay, isInFrontOfWall, isSunUp } from './sun-day.js';

const COMPASS_POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compassPoint = azimuth => COMPASS_POINTS[Math.round((((azimuth % 360) + 360) % 360) / 22.5) % 16];

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Solstice declination used for the idealised reference tracks. */
const SOLSTICE_DECLINATION = 23.44;
const HOUR = 3600000, MINUTE = 60000;

/** The page ground: this view draws on the palette's white. */
export const sunPathGround = config => PALETTES[config.palette].wh;

/* Chart geometry: the horizon circle. */
const CENTRE_X = 600, CENTRE_Y = 590, HORIZON_RADIUS = 450;

/**
 * @param {import('../config.js').Config} config
 * @param {number} now  the instant to draw (epoch ms)
 * @returns {string} SVG markup for a 1200 × 1600 page
 */
export function renderSunPath(config, now) {
  const { facing, tz } = config;
  const base = PALETTES[config.palette];
  const ink = { ...base, bk: base.wh, wh: base.bk }; // white ground: swap black and white
  const day = describeSunDay(config, now);
  const { dayStart, dayMinutes, samples, sunrise, sunset } = day;
  const sunNow = sunPosition(config, now);
  const sunIsUp = isSunUp(sunNow);

  /** Sky position to chart point: the zenith at the centre, the horizon on the circle. */
  const toChart = (altitude, azimuth) => {
    const radius = (90 - Math.max(altitude, 0)) / 90 * HORIZON_RADIUS, angle = (azimuth - facing) * DEGREES;
    return [CENTRE_X + radius * Math.sin(angle), CENTRE_Y - radius * Math.cos(angle)];
  };
  const clock = instant => formatClock(instant, tz);

  let svg = '';
  svg += `<rect width="1200" height="1600" fill="${sunPathGround(config)}"/>`;
  svg += `<defs><clipPath id="dial"><circle cx="${CENTRE_X}" cy="${CENTRE_Y}" r="${HORIZON_RADIUS}"/></clipPath></defs>`;

  /* stars */
  const random = seededRandom(20261210);
  for (let k = 0; k < 140; k++) {
    const x = 30 + random() * 1140, y = 90 + random() * 1000;
    if (Math.hypot(x - CENTRE_X, y - CENTRE_Y) < HORIZON_RADIUS + 75) continue;
    const pick = random(), colour = pick < 0.7 ? ink.wh : pick < 0.85 ? ink.rd : ink.bl;
    svg += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${random() < 0.8 ? 2 : 3}" height="${random() < 0.8 ? 2 : 3}" fill="${colour}"/>`;
  }
  const sparkle = (x, y, s, colour) => `<path d="M${x} ${y - s}Q${x + s * 0.12} ${y - s * 0.12} ${x + s} ${y}Q${x + s * 0.12} ${y + s * 0.12} ${x} ${y + s}Q${x - s * 0.12} ${y + s * 0.12} ${x - s} ${y}Q${x - s * 0.12} ${y - s * 0.12} ${x} ${y - s}Z" fill="${colour}"/>`;
  svg += sparkle(110, 170, 18, ink.rd) + sparkle(1100, 210, 16, ink.bl) + sparkle(105, 1010, 16, ink.bl) + sparkle(1095, 1020, 18, ink.rd);

  /* altitude rings */
  for (const altitude of [30, 60]) svg += `<circle cx="${CENTRE_X}" cy="${CENTRE_Y}" r="${(90 - altitude) / 90 * HORIZON_RADIUS}" fill="none" stroke="${ink.wh}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 11"/>`;
  svg += `<circle cx="${CENTRE_X}" cy="${CENTRE_Y}" r="${HORIZON_RADIUS}" fill="none" stroke="${ink.wh}" stroke-width="3"/>`;
  for (const altitude of [30, 60]) svg += text(CENTRE_X + 8, CENTRE_Y - (90 - altitude) / 90 * HORIZON_RADIUS + 26, altitude + '°', 20, ink.wh, { w: 500 });
  svg += `<path d="M${CENTRE_X - 9} ${CENTRE_Y}H${CENTRE_X + 9}M${CENTRE_X} ${CENTRE_Y - 9}V${CENTRE_Y + 9}" stroke="${ink.wh}" stroke-width="2"/>`;

  /* compass ticks and labels */
  for (let azimuth = 0; azimuth < 360; azimuth += 5) {
    const angle = (azimuth - facing) * DEGREES, length = azimuth % 45 === 0 ? 18 : azimuth % 15 === 0 ? 11 : 6;
    const dx = Math.sin(angle), dy = -Math.cos(angle);
    svg += `<line x1="${(CENTRE_X + dx * HORIZON_RADIUS).toFixed(1)}" y1="${(CENTRE_Y + dy * HORIZON_RADIUS).toFixed(1)}" x2="${(CENTRE_X + dx * (HORIZON_RADIUS + length)).toFixed(1)}" y2="${(CENTRE_Y + dy * (HORIZON_RADIUS + length)).toFixed(1)}" stroke="${ink.wh}" stroke-width="${azimuth % 45 === 0 ? 3 : 2}"/>`;
  }
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((label, k) => {
    const angle = (k * 45 - facing) * DEGREES, radius = HORIZON_RADIUS + 44;
    if (Math.abs(Math.sin(angle)) < 0.2 && Math.cos(angle) > 0) return; // keep the top clear for the facing label
    svg += text(CENTRE_X + Math.sin(angle) * radius, CENTRE_Y - Math.cos(angle) * radius, label, 28, label === 'N' ? ink.rd : ink.wh, { w: 700, a: 'middle', db: 'central' });
  });

  /* wall line, front arc and facing marker */
  const [wallX1, wallY1] = toChart(0, facing - 90), [wallX2, wallY2] = toChart(0, facing + 90);
  svg += `<line x1="${wallX1}" y1="${wallY1}" x2="${wallX2}" y2="${wallY2}" stroke="${ink.gr}" stroke-width="4" stroke-dasharray="14 8"/>`;
  const arcRadius = HORIZON_RADIUS + 26;
  svg += `<path d="M${CENTRE_X - arcRadius} ${CENTRE_Y}A${arcRadius} ${arcRadius} 0 0 1 ${CENTRE_X + arcRadius} ${CENTRE_Y}" fill="none" stroke="${ink.gr}" stroke-width="6"/>`;
  svg += `<path d="M${CENTRE_X} ${CENTRE_Y - HORIZON_RADIUS - 34}l-14 -18h28z" fill="${ink.gr}"/>`;
  svg += text(CENTRE_X, CENTRE_Y - HORIZON_RADIUS - 64, `FACING ${Math.round(facing)}° ${compassPoint(facing)}`, 24, ink.wh, { w: 700, a: 'middle', ls: 3 });

  /** Path through sky positions, lifting the pen while the sun is below the horizon. */
  const skyPath = positions => {
    let d = '', penDown = false;
    for (const { altitude, azimuth } of positions) {
      if (altitude >= 0) {
        const [x, y] = toChart(altitude, azimuth);
        d += (penDown ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        penDown = true;
      } else penDown = false;
    }
    return d;
  };

  /* reference tracks: June solstice, equinox, December solstice */
  const referenceTrack = (declination, colour, width, dash) => {
    const positions = [];
    for (let hourAngle = -180; hourAngle <= 180; hourAngle += 1) positions.push(idealisedSunPosition(config.lat, declination, hourAngle));
    return `<path d="${skyPath(positions)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
  };
  svg += referenceTrack(SOLSTICE_DECLINATION, ink.rd, 5, '0 12') + referenceTrack(0, ink.wh, 3, '0 10') + referenceTrack(-SOLSTICE_DECLINATION, ink.bl, 5, '0 12');

  /* today's track, every two minutes */
  const todayPath = skyPath(samples.filter((_, i) => i % 2 === 0));
  svg += `<path d="${todayPath}" fill="none" stroke="${ink.wh}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;
  svg += `<path d="${todayPath}" fill="none" stroke="${ink.ye}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;

  /* hour marks on today's track, labelled on the side away from the noon point */
  const [noonX, noonY] = toChart(day.noonAltitude, day.noonAzimuth);
  const noonIsOffCentre = Math.hypot(noonX - CENTRE_X, noonY - CENTRE_Y) > 40;
  const sunNowPoint = sunIsUp ? toChart(sunNow.altitude, sunNow.azimuth) : [-999, -999];
  const firstHour = Math.ceil((dayStart + 1) / HOUR) * HOUR;
  for (let hour = firstHour - 2 * HOUR; hour < dayStart + dayMinutes * MINUTE; hour += HOUR) {
    const i = Math.round((hour - dayStart) / MINUTE);
    if (i < 3 || i > dayMinutes - 3 || samples[i].altitude < 1.5) continue;
    const [x, y] = toChart(samples[i].altitude, samples[i].azimuth);
    // Label offset: perpendicular to the track, from the points 3 minutes either side.
    const [beforeX, beforeY] = toChart(Math.max(samples[i - 3].altitude, 0), samples[i - 3].azimuth);
    const [afterX, afterY] = toChart(Math.max(samples[i + 3].altitude, 0), samples[i + 3].azimuth);
    const length = Math.hypot(afterX - beforeX, afterY - beforeY) || 1;
    let normalX = -(afterY - beforeY) / length, normalY = (afterX - beforeX) / length;
    if (noonIsOffCentre ? (normalX * (noonX - CENTRE_X) + normalY * (noonY - CENTRE_Y)) < 0 : normalX < 0) { normalX = -normalX; normalY = -normalY; }
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${ink.ye}" stroke="${ink.wh}" stroke-width="2.5"/>`;
    const labelX = x + normalX * 30, labelY = y + normalY * 30;
    if (Math.hypot(labelX - sunNowPoint[0], labelY - sunNowPoint[1]) > 48) svg += text(labelX, labelY, clock(hour).slice(0, 2), 22, ink.wh, { w: 600, a: 'middle', db: 'central' });
  }

  /* the sun now */
  if (sunIsUp) {
    const [x, y] = sunNowPoint.map(v => v.toFixed(1));
    svg += `<line x1="${CENTRE_X}" y1="${CENTRE_Y}" x2="${x}" y2="${y}" stroke="${ink.ye}" stroke-width="2" stroke-dasharray="2 6"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="35" fill="${ink.wh}"/><circle cx="${x}" cy="${y}" r="31" fill="${ink.bk}"/><circle cx="${x}" cy="${y}" r="27" fill="${ink.ye}" stroke="${ink.wh}" stroke-width="2"/>`;
    svg += text(sunNowPoint[0], sunNowPoint[1] + 1, 'NOW', 15, ink.wh, { w: 700, a: 'middle', db: 'central' });
  }

  /* header */
  const local = localDate(now, tz);
  svg += `<rect x="60" y="43" width="18" height="7" fill="${ink.ye}" stroke="${ink.wh}" stroke-width="1"/>`;
  svg += text(94, 63, 'SUN PATH', 25, ink.wh, { w: 600, ls: 6 });
  svg += text(1140, 63, `${WEEKDAYS[local.getUTCDay()]}  ${MONTHS[local.getUTCMonth()]} ${local.getUTCDate()}, ${local.getUTCFullYear()}  ·  ${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`, 25, ink.bl, { w: 700, a: 'end', ls: 3 });

  /* title */
  svg += text(600, 1188, 'Sun Path', 112, ink.wh, { w: 700, a: 'middle', ls: -2 });
  const latitude = Math.abs(config.lat).toFixed(4) + '° ' + (config.lat >= 0 ? 'N' : 'S');
  const longitude = Math.abs(config.lon).toFixed(4) + '° ' + (config.lon >= 0 ? 'E' : 'W');
  svg += text(600, 1234, `${latitude}  ·  ${longitude}  ·  Sun declination ${day.noonDeclination.toFixed(1)}°`, 27, ink.bl, { w: 500, a: 'middle' });

  /* legend */
  const legend = [['Today', ink.ye, 7, ''], ['June solstice', ink.rd, 5, '0 12'], ['Equinox', ink.wh, 3, '0 10'], ['Dec solstice', ink.bl, 5, '0 12']];
  const widths = legend.map(([label]) => 52 + label.length * 11.2 + 28); // approximate Inter 20 px advance
  let legendX = 600 - (widths.reduce((a, b) => a + b, 0) - 28) / 2;
  legend.forEach(([label, colour, width, dash], k) => {
    if (colour === ink.ye) svg += `<line x1="${legendX + 4}" y1="1268" x2="${legendX + 40}" y2="1268" stroke="${ink.wh}" stroke-width="11" stroke-linecap="round"/>`;
    svg += `<line x1="${legendX + 4}" y1="1268" x2="${legendX + 40}" y2="1268" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    svg += text(legendX + 52, 1275, label, 20, ink.wh, { w: 500 });
    legendX += widths[k];
  });

  /* stat blocks */
  const statBlock = (x, colour, label, value, detail) =>
    `<rect x="${x}" y="1300" width="7" height="118" fill="${colour}"/>` + text(x + 28, 1330, label, 21, ink.wh, { w: 600, ls: 4 }) + text(x + 28, 1385, value, 50, ink.wh, { w: 700 }) + text(x + 28, 1414, detail, 22, ink.wh, { w: 400 });
  let sunNowValue, sunNowDetail;
  if (sunIsUp) {
    sunNowValue = Math.max(sunNow.altitude, 0).toFixed(1) + '° up';
    sunNowDetail = `${Math.round(sunNow.azimuth)}° ${compassPoint(sunNow.azimuth)} · ${isInFrontOfWall(sunNow.azimuth, facing) ? 'on the wall' : 'behind the wall'}`;
  } else {
    sunNowValue = 'Set';
    sunNowDetail = now < (sunrise || 0) ? `rises at ${clock(sunrise)}` : `rose ${clock(sunrise)} · set ${clock(sunset)}`;
  }
  const windows = day.wallWindows.map(([start, end]) => `${clock(dayStart + start * MINUTE)}–${clock(dayStart + end * MINUTE)}`);
  const wallDetail = windows.length === 0 ? 'no direct sun today' : windows.length <= 2 ? windows.join(', ') : `${windows.length} windows today`;
  svg += statBlock(60, ink.ye, 'SUN NOW', sunNowValue, sunNowDetail);
  svg += statBlock(420, ink.bl, 'DAYLIGHT', formatDuration(day.daylightMinutes), `${clock(sunrise)} → ${clock(sunset)}`);
  svg += statBlock(780, ink.gr, 'SUN ON WALL', formatDuration(day.wallMinutes), wallDetail);

  /* table */
  svg += `<rect x="60" y="1443" width="1080" height="2" fill="${ink.bl}"/>`;
  svg += text(600, 1478, 'TODAY  /  LOCAL TIME AND BEARINGS', 21, ink.wh, { w: 500, a: 'middle', ls: 5 });
  const bearing = azimuth => (azimuth == null ? '—' : Math.round(azimuth) + '°');
  const columns = [
    ['Dawn', clock(day.dawn), ink.bl], ['Sunrise', clock(sunrise), ink.ye], ['Solar noon', clock(day.noon), ink.wh], ['Sunset', clock(sunset), ink.rd],
    ['Dusk', clock(day.dusk), ink.bl], ['Noon alt.', day.noonAltitude.toFixed(1) + '°', ink.wh],
    ['Rise az.', bearing(day.sunriseAzimuth), ink.ye], ['Set az.', bearing(day.sunsetAzimuth), ink.rd],
  ];
  columns.forEach(([label, value, colour], k) => {
    const x = 127 + k * 135;
    svg += `<circle cx="${x}" cy="1504" r="7" fill="${colour}" stroke="${ink.wh}" stroke-width="1.5"/>`;
    svg += text(x, 1537, label, 21, ink.wh, { w: 500, a: 'middle' });
    svg += text(x, 1572, value, 28, ink.wh, { w: 600, a: 'middle' });
  });

  return svg;
}
