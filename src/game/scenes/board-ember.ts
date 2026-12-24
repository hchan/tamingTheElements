import type Phaser from 'phaser';

/** Luminance to ember, as [luminance, r, g, b] stops: dark rock turns red, the cracks glow orange to yellow. */
const RAMP = [[0, 45, 8, 4], [28, 105, 24, 8], [45, 160, 44, 10], [65, 215, 80, 16], [90, 255, 150, 36], [130, 255, 222, 120]] as const;
/** Crack-rich squares [x, y, side] of the installed fire floor, one per square of the fire ring (row by row, centre skipped). */
const CROPS = [[780, 320, 200], [880, 440, 180], [660, 490, 170], [250, 500, 180], [890, 520, 160], [1040, 20, 200], [200, 510, 180], [700, 500, 160]] as const;
const CELL = 128;
const KEY = 'board:ember';

export function emberColor(lum: number): [number, number, number] {
  const above = RAMP.findIndex((s, i) => i > 0 && lum <= s[0]);
  const hi = above < 0 ? RAMP.length - 1 : above;
  const a = RAMP[hi - 1] ?? RAMP[0];
  const b = RAMP[hi] ?? RAMP[0];
  const t = Math.min(1, Math.max(0, (lum - a[0]) / (b[0] - a[0])));
  return [Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t), Math.round(a[3] + (b[3] - a[3]) * t)];
}

/** Composes (once) the hot floor of the fire ring from the installed art. Undefined without that art or a 2D canvas. */
export function emberTexture(textures: Phaser.Textures.TextureManager): string | undefined {
  if (textures.exists(KEY)) return KEY;
  if (!textures.exists('bg:fire')) return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL * 3;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return undefined;
  const source = textures.get('bg:fire').getSourceImage() as HTMLImageElement;
  CROPS.forEach(([x, y, side], i) => {
    const n = i < 4 ? i : i + 1;
    ctx.drawImage(source, x, y, side, side, (n % 3) * CELL, Math.floor(n / 3) * CELL, CELL, CELL);
  });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  for (let p = 0; p < px.length; p += 4) {
    const [r, g, b] = emberColor(0.3 * (px[p] ?? 0) + 0.59 * (px[p + 1] ?? 0) + 0.11 * (px[p + 2] ?? 0));
    px[p] = r;
    px[p + 1] = g;
    px[p + 2] = b;
  }
  ctx.putImageData(image, 0, 0);
  textures.addCanvas(KEY, canvas);
  return KEY;
}
