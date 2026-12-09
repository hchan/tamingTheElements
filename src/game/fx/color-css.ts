/** The one place a 0xRRGGBB number becomes a CSS colour string (canvas 2D fills, Phaser text colours). */
/** Masked to 24 bits so out-of-range or negative input never yields a malformed colour; NaN and Infinity become 0 (ToInt32). */
export const hex = (c: number): string => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
/** "r,g,b" for building rgba(...) strings with a varying alpha. */
export const rgbCsv = (c: number): string => `${String((c >> 16) & 255)},${String((c >> 8) & 255)},${String(c & 255)}`;
export const rgbaCss = (c: number, a: number): string => `rgba(${rgbCsv(c)},${String(a)})`;
