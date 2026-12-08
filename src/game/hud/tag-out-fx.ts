/**
 * The tag-out stinger: a short ghost of the outgoing hero that slides off towards its team's side and fades as the tag-in
 * flash plays. Pure pose, no Phaser, no sim state. Reduced motion: a static fade, no slide.
 */
export const TAG_OUT_TICKS = 20;
const SLIDE_PX = 1.4;
const PEAK_ALPHA = 0.6;

/** `h` = the outgoing hero's height; `dir` = 1 slides right, -1 left (the view slides towards the arena centre). Zero alpha outside 0..TAG_OUT_TICKS. */
export function tagOutPose(t: number, h: number, dir: number, reduced: boolean): { readonly alpha: number; readonly dx: number } {
  if (t < 0 || t >= TAG_OUT_TICKS) return { alpha: 0, dx: 0 };
  const p = t / TAG_OUT_TICKS;
  return { alpha: PEAK_ALPHA * (1 - p), dx: reduced ? 0 : dir * h * SLIDE_PX * p * (2 - p) };
}
