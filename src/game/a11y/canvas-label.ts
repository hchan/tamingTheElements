/** Plain-words name for the game canvas: it has a label but no per-object semantics. */
export const CANVAS_LABEL = 'Game arena. Match events are announced in the live region.';

/** Gives the canvas an image role and a label so assistive technology names it. */
export function labelCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', CANVAS_LABEL);
}
