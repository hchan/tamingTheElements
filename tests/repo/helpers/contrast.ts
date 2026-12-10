/** WCAG 2.x relative luminance and contrast ratio for repo tests. */
export type Rgb = [number, number, number];

/** Relative luminance of 0-255 channels. */
export function lumRgb([r, g, b]: Rgb): number {
  const f = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Contrast ratio (1 to 21) of two Rgb colours, order independent. */
export function ratioRgb(a: Rgb, b: Rgb): number {
  const [hi, lo] = [lumRgb(a), lumRgb(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function hexToRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** Relative luminance of a `#rrggbb` colour. */
export function lum(hex: string): number {
  return lumRgb(hexToRgb(hex));
}

/** Contrast ratio of two `#rrggbb` colours, order independent. */
export function ratio(a: string, b: string): number {
  return ratioRgb(hexToRgb(a), hexToRgb(b));
}
