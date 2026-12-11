/**
 * The six inks of the Spectra 6 E Ink panel.
 * `pure` is plain RGB for the display to dither; `device` is the panel's measured colours.
 * Keys: bk black, wh white, bl blue, gr green, rd red, ye yellow.
 */
export const PALETTES = Object.freeze({
  pure:   Object.freeze({ bk: '#000000', wh: '#ffffff', bl: '#0000ff', gr: '#00ff00', rd: '#ff0000', ye: '#ffff00' }),
  device: Object.freeze({ bk: '#191e21', wh: '#e8e8e8', bl: '#2157ba', gr: '#125f20', rd: '#b21318', ye: '#efde44' }),
});
