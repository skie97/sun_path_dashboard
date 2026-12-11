/**
 * Small SVG-markup builders shared by every dashboard view.
 * Views return markup for a 1200 × 1600 portrait page; orientPage turns it for the panel.
 */

export const PAGE_WIDTH = 1200;
export const PAGE_HEIGHT = 1600;

export const escapeXml = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * A <text> element. Options: w font weight (600), a text-anchor ('start'),
 * ls letter-spacing, db dominant-baseline.
 */
export function text(x, y, content, size, fill, options = {}) {
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" font-weight="${options.w || 600}" text-anchor="${options.a || 'start'}"${options.ls ? ` letter-spacing="${options.ls}"` : ''}${options.db ? ` dominant-baseline="${options.db}"` : ''}>${escapeXml(content)}</text>`;
}

/** Deterministic pseudo-random numbers in [0, 1) (LCG), so decoration is the same every draw. */
export function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Rotates portrait page markup clockwise by 0, 90, 180 or 270 degrees.
 * @returns {{viewBox: string, markup: string}}
 */
export function orientPage(markup, rotate) {
  if (rotate === 90 || rotate === 270) {
    const transform = rotate === 90 ? `translate(${PAGE_HEIGHT} 0) rotate(90)` : `translate(0 ${PAGE_WIDTH}) rotate(-90)`;
    return { viewBox: `0 0 ${PAGE_HEIGHT} ${PAGE_WIDTH}`, markup: `<g transform="${transform}">${markup}</g>` };
  }
  if (rotate === 180) {
    return { viewBox: `0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`, markup: `<g transform="translate(${PAGE_WIDTH} ${PAGE_HEIGHT}) rotate(180)">${markup}</g>` };
  }
  return { viewBox: `0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`, markup };
}
