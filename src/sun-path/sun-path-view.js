/**
 * The sun-path dashboard: a top-down polar sky chart turned so the wall's facing direction
 * is at the top, with today's sun track, solstice and equinox tracks, the sun now, and
 * daylight statistics below. White ground (the palette's black and white are swapped).
 */
import { PALETTES } from '../shared/palette.js';
import { text, seededRandom } from '../shared/svg.js';
import { localDate, pad2, formatClock, formatDuration } from '../shared/time-zone.js';
import { sunAt, altitudeAzimuth, refract, D2R } from './solar-position.js';
import { describeSunDay, isInFrontOfWall, HORIZON_ALTITUDE } from './sun-day.js';

const COMPASS_POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compassPoint = az => COMPASS_POINTS[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Solstice declination used for the reference tracks. */
const SOLSTICE_DECLINATION = 23.44;

/**
 * @param {import('../config.js').Config} config
 * @param {number} now  the instant to draw (epoch ms)
 * @returns {string} SVG markup for a 1200 × 1600 page
 */
export function renderSunPath(config, now) {
  // DEBT: short names (c, P, S, o, proj…) kept from the original single-file page so this move
  // stayed byte-identical; rename them when step 2 replaces the sun maths.
  const c = config;
  const base = PALETTES[c.palette], P = { ...base, bk: base.wh, wh: base.bk };
  const day = describeSunDay(c, now);
  const { dayStart: day0, dayMinutes: dayLen, samples: S, sunrise: rise, sunset: set, noonIndex: ni } = day;
  const CX = 600, CY = 590, R = 450;
  const proj = (alt, az) => {
    const r = (90 - Math.max(alt, 0)) / 90 * R, th = (az - c.facing) * D2R;
    return [CX + r * Math.sin(th), CY - r * Math.cos(th)];
  };
  const cur = sunAt(now, c.lat, c.lon);
  const sunIsUp = cur.app > HORIZON_ALTITUDE;

  let o = '';
  o += `<rect width="1200" height="1600" fill="${P.bk}"/>`;
  o += `<defs><clipPath id="dial"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath></defs>`;

  /* stars */
  const rnd = seededRandom(20261210);
  for (let k = 0; k < 140; k++) {
    const x = 30 + rnd() * 1140, y = 90 + rnd() * 1000;
    if (Math.hypot(x - CX, y - CY) < R + 75) continue;
    const pick = rnd(), col = pick < 0.7 ? P.wh : pick < 0.85 ? P.rd : P.bl;
    o += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${rnd() < 0.8 ? 2 : 3}" height="${rnd() < 0.8 ? 2 : 3}" fill="${col}"/>`;
  }
  const sparkle = (x, y, s, col) => `<path d="M${x} ${y - s}Q${x + s * 0.12} ${y - s * 0.12} ${x + s} ${y}Q${x + s * 0.12} ${y + s * 0.12} ${x} ${y + s}Q${x - s * 0.12} ${y + s * 0.12} ${x - s} ${y}Q${x - s * 0.12} ${y - s * 0.12} ${x} ${y - s}Z" fill="${col}"/>`;
  o += sparkle(110, 170, 18, P.rd) + sparkle(1100, 210, 16, P.bl) + sparkle(105, 1010, 16, P.bl) + sparkle(1095, 1020, 18, P.rd);

  const [bx1, by1] = proj(0, c.facing - 90), [bx2, by2] = proj(0, c.facing + 90);

  /* altitude rings */
  for (const a of [30, 60]) o += `<circle cx="${CX}" cy="${CY}" r="${(90 - a) / 90 * R}" fill="none" stroke="${P.wh}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 11"/>`;
  o += `<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${P.wh}" stroke-width="3"/>`;
  for (const a of [30, 60]) { const r = (90 - a) / 90 * R; o += text(CX + 8, CY - r + 26, a + '°', 20, P.wh, { w: 500 }); }
  o += `<path d="M${CX - 9} ${CY}H${CX + 9}M${CX} ${CY - 9}V${CY + 9}" stroke="${P.wh}" stroke-width="2"/>`;

  /* compass ticks and labels */
  for (let az = 0; az < 360; az += 5) {
    const th = (az - c.facing) * D2R, len = az % 45 === 0 ? 18 : az % 15 === 0 ? 11 : 6;
    const sx = Math.sin(th), sy = -Math.cos(th);
    o += `<line x1="${(CX + sx * R).toFixed(1)}" y1="${(CY + sy * R).toFixed(1)}" x2="${(CX + sx * (R + len)).toFixed(1)}" y2="${(CY + sy * (R + len)).toFixed(1)}" stroke="${P.wh}" stroke-width="${az % 45 === 0 ? 3 : 2}"/>`;
  }
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((lab, k) => {
    const th = (k * 45 - c.facing) * D2R, rr = R + 44;
    if (Math.abs(Math.sin(th)) < 0.2 && Math.cos(th) > 0) return; // keep the top clear for the facing label
    o += text(CX + Math.sin(th) * rr, CY - Math.cos(th) * rr, lab, 28, lab === 'N' ? P.rd : P.wh, { w: 700, a: 'middle', db: 'central' });
  });

  /* wall line, front arc and facing marker */
  o += `<line x1="${bx1}" y1="${by1}" x2="${bx2}" y2="${by2}" stroke="${P.gr}" stroke-width="4" stroke-dasharray="14 8"/>`;
  const Ra = R + 26;
  o += `<path d="M${CX - Ra} ${CY}A${Ra} ${Ra} 0 0 1 ${CX + Ra} ${CY}" fill="none" stroke="${P.gr}" stroke-width="6"/>`;
  o += `<path d="M${CX} ${CY - R - 34}l-14 -18h28z" fill="${P.gr}"/>`;
  o += text(CX, CY - R - 64, `FACING ${Math.round(c.facing)}° ${compassPoint(c.facing)}`, 24, P.wh, { w: 700, a: 'middle', ls: 3 });

  /* reference tracks: June solstice, equinox, December solstice */
  const track = (decl, col, width, dash) => {
    let d = '', pen = false;
    for (let H = -180; H <= 180; H += 1) {
      const g = altitudeAzimuth(c.lat, decl, H), a = refract(g.alt);
      if (a >= 0) { const [x, y] = proj(a, g.az); d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; } else pen = false;
    }
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  };
  o += track(SOLSTICE_DECLINATION, P.rd, 5, '0 12') + track(0, P.wh, 3, '0 10') + track(-SOLSTICE_DECLINATION, P.bl, 5, '0 12');

  /* today's track */
  let d = '', pen = false;
  for (let i = 0; i <= dayLen; i += 2) {
    const s = S[i];
    if (s.app >= 0) { const [x, y] = proj(s.app, s.az); d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; } else pen = false;
  }
  o += `<path d="${d}" fill="none" stroke="${P.wh}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;
  o += `<path d="${d}" fill="none" stroke="${P.ye}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;

  /* hour marks on today's track, labelled on the side away from the noon point */
  const [qx, qy] = proj(day.noonAltitude, S[ni].az);
  const away = Math.hypot(qx - CX, qy - CY) > 40;
  const curXY = sunIsUp ? proj(cur.app, cur.az) : [-999, -999];
  const firstHour = Math.ceil((day0 + 1) / 3600000) * 3600000;
  for (let t = firstHour - 3600000 * 2; t < day0 + dayLen * 60000; t += 3600000) {
    const i = Math.round((t - day0) / 60000);
    if (i < 3 || i > dayLen - 3 || S[i].app < 1.5) continue;
    const [x, y] = proj(S[i].app, S[i].az);
    const [xa, ya] = proj(Math.max(S[i - 3].app, 0), S[i - 3].az), [xb, yb] = proj(Math.max(S[i + 3].app, 0), S[i + 3].az);
    let tx = xb - xa, ty = yb - ya; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    let nx = -ty, ny = tx;
    if (away ? (nx * (qx - CX) + ny * (qy - CY)) < 0 : nx < 0) { nx = -nx; ny = -ny; }
    o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${P.ye}" stroke="${P.wh}" stroke-width="2.5"/>`;
    if (Math.hypot(x + nx * 30 - curXY[0], y + ny * 30 - curXY[1]) > 48) o += text(x + nx * 30, y + ny * 30, formatClock(t, c.tz).slice(0, 2), 22, P.wh, { w: 600, a: 'middle', db: 'central' });
  }

  /* the sun now */
  if (sunIsUp) {
    const [x, y] = proj(cur.app, cur.az);
    o += `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${P.ye}" stroke-width="2" stroke-dasharray="2 6"/>`;
    o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="35" fill="${P.wh}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" fill="${P.bk}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="27" fill="${P.ye}" stroke="${P.wh}" stroke-width="2"/>`;
    o += text(x, y + 1, 'NOW', 15, P.wh, { w: 700, a: 'middle', db: 'central' });
  }

  /* header */
  const lnow = localDate(now, c.tz);
  o += `<rect x="60" y="43" width="18" height="7" fill="${P.ye}" stroke="${P.wh}" stroke-width="1"/>`;
  o += text(94, 63, 'SUN PATH', 25, P.wh, { w: 600, ls: 6 });
  o += text(1140, 63, `${WEEKDAYS[lnow.getUTCDay()]}  ${MONTHS[lnow.getUTCMonth()]} ${lnow.getUTCDate()}, ${lnow.getUTCFullYear()}  ·  ${pad2(lnow.getUTCHours())}:${pad2(lnow.getUTCMinutes())}`, 25, P.bl, { w: 700, a: 'end', ls: 3 });

  /* title */
  o += text(600, 1188, 'Sun Path', 112, P.wh, { w: 700, a: 'middle', ls: -2 });
  const latS = Math.abs(c.lat).toFixed(4) + '° ' + (c.lat >= 0 ? 'N' : 'S'), lonS = Math.abs(c.lon).toFixed(4) + '° ' + (c.lon >= 0 ? 'E' : 'W');
  o += text(600, 1234, `${latS}  ·  ${lonS}  ·  Sun declination ${S[ni].decl.toFixed(1)}°`, 27, P.bl, { w: 500, a: 'middle' });

  /* legend */
  const legend = [['Today', P.ye, 7, ''], ['June solstice', P.rd, 5, '0 12'], ['Equinox', P.wh, 3, '0 10'], ['Dec solstice', P.bl, 5, '0 12']];
  const widths = legend.map(l => 52 + l[0].length * 11.2 + 28);
  let lx = 600 - (widths.reduce((a, b) => a + b, 0) - 28) / 2;
  legend.forEach((l, k) => {
    if (l[1] === P.ye) o += `<line x1="${lx + 4}" y1="1268" x2="${lx + 40}" y2="1268" stroke="${P.wh}" stroke-width="11" stroke-linecap="round"/>`;
    if (l[1]) o += `<line x1="${lx + 4}" y1="1268" x2="${lx + 40}" y2="1268" stroke="${l[1]}" stroke-width="${l[2]}" stroke-linecap="round"${l[3] ? ` stroke-dasharray="${l[3]}"` : ''}/>`;
    o += text(lx + 52, 1275, l[0], 20, P.wh, { w: 500 });
    lx += widths[k];
  });

  /* stat blocks */
  const block = (x, col, label, big, sub) =>
    `<rect x="${x}" y="1300" width="7" height="118" fill="${col}"/>` + text(x + 28, 1330, label, 21, P.wh, { w: 600, ls: 4 }) + text(x + 28, 1385, big, 50, P.wh, { w: 700 }) + text(x + 28, 1414, sub, 22, P.wh, { w: 400 });
  let nowBig, nowSub;
  if (sunIsUp) {
    nowBig = Math.max(cur.app, 0).toFixed(1) + '° up';
    nowSub = `${Math.round(cur.az)}° ${compassPoint(cur.az)} · ${isInFrontOfWall(cur.az, c.facing) ? 'on the wall' : 'behind the wall'}`;
  } else {
    nowBig = 'Set';
    nowSub = now < (rise || 0) ? `rises at ${formatClock(rise, c.tz)}` : `rose ${formatClock(rise, c.tz)} · set ${formatClock(set, c.tz)}`;
  }
  const windows = day.wallWindows.map(r => `${formatClock(day0 + r[0] * 60000, c.tz)}–${formatClock(day0 + r[1] * 60000, c.tz)}`);
  const wallSub = windows.length === 0 ? 'no direct sun today' : windows.length <= 2 ? windows.join(', ') : `${windows.length} windows today`;
  o += block(60, P.ye, 'SUN NOW', nowBig, nowSub);
  o += block(420, P.bl, 'DAYLIGHT', formatDuration(day.daylightMinutes), `${formatClock(rise, c.tz)} → ${formatClock(set, c.tz)}`);
  o += block(780, P.gr, 'SUN ON WALL', formatDuration(day.wallMinutes), wallSub);

  /* table */
  o += `<rect x="60" y="1443" width="1080" height="2" fill="${P.bl}"/>`;
  o += text(600, 1478, 'TODAY  /  LOCAL TIME AND BEARINGS', 21, P.wh, { w: 500, a: 'middle', ls: 5 });
  const columns = [
    ['Dawn', formatClock(day.dawn, c.tz), P.bl], ['Sunrise', formatClock(rise, c.tz), P.ye], ['Solar noon', formatClock(day.noon, c.tz), P.wh], ['Sunset', formatClock(set, c.tz), P.rd],
    ['Dusk', formatClock(day.dusk, c.tz), P.bl], ['Noon alt.', day.noonAltitude.toFixed(1) + '°', P.wh],
    ['Rise az.', day.sunriseAzimuth == null ? '—' : Math.round(day.sunriseAzimuth) + '°', P.ye], ['Set az.', day.sunsetAzimuth == null ? '—' : Math.round(day.sunsetAzimuth) + '°', P.rd],
  ];
  columns.forEach((cl, k) => {
    const x = 127 + k * 135;
    o += `<circle cx="${x}" cy="1504" r="7" fill="${cl[2]}" stroke="${P.wh}" stroke-width="1.5"/>`;
    o += text(x, 1537, cl[0], 21, P.wh, { w: 500, a: 'middle' });
    o += text(x, 1572, cl[1], 28, P.wh, { w: 600, a: 'middle' });
  });

  return o;
}
