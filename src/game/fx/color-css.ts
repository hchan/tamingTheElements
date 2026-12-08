/** The one place a 0xRRGGBB number becomes a CSS colour string (canvas 2D fills, Phaser text colours). */
export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
/** "r,g,b" for building rgba(...) strings with a varying alpha. */
export const rgbCsv = (c: number): string => `${String((c >> 16) & 255)},${String((c >> 8) & 255)},${String(c & 255)}`;
export const rgbaCss = (c: number, a: number): string => `rgba(${rgbCsv(c)},${String(a)})`;
