/** Pure aspect-fit for the super cut-in portrait: keeps the frame's own aspect inside a square box. */
export interface FitSize {
  readonly w: number;
  readonly h: number;
}

/** Scale (frameW x frameH) so its longer side equals `box`; never stretches. Zero/invalid frame size gives the square box. */
export function fitInBox(frameW: number, frameH: number, box: number): FitSize {
  if (!(frameW > 0) || !(frameH > 0) || !Number.isFinite(frameW) || !Number.isFinite(frameH)) return { w: box, h: box };
  if (frameW === frameH) return { w: box, h: box };
  const s = box / Math.max(frameW, frameH);
  return { w: frameW * s, h: frameH * s };
}
