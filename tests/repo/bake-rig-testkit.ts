import { encodePng } from '../../tools/assets/png-lite';

/** Shared helpers of the bake-rig-*.test.ts files. */
export const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
export const png = (w: number, h: number, px: (i: number) => [number, number, number, number]): Uint8Array => {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(px(i), i * 4);
  return encodePng({ width: w, height: h, data });
};
