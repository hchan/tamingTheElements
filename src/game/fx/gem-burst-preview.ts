import { gemBurst, shardOutline } from './gem-burst';
import { GEM_ELEMENTS, type GemElement } from './gem-shapes';

/** The slice of CanvasRenderingContext2D the preview paints with (duck-typed so a test can record it). */
export interface PreviewCtx {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
}

export const PREVIEW_CELL = 160;
/** Age (ticks) of the previewed pickup burst: mid-flight, shards still opaque. */
export const PREVIEW_AGE = 10;

const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Draws one pickup burst per element side by side (dev preview of the debris outlines); returns the elements drawn, in order. */
export function drawGemBurstPreview(ctx: PreviewCtx): GemElement[] {
  ctx.fillStyle = '#14110e';
  ctx.fillRect(0, 0, PREVIEW_CELL * GEM_ELEMENTS.length, PREVIEW_CELL);
  GEM_ELEMENTS.forEach((el, i) => {
    for (const s of gemBurst(el, 'pickup', PREVIEW_CELL * i + PREVIEW_CELL / 2, PREVIEW_CELL / 2, PREVIEW_AGE, 1, false)) {
      const pts = shardOutline(s);
      ctx.beginPath();
      pts.forEach((p, k) => {
        if (k === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = css(s.color);
      ctx.strokeStyle = '#0a0806';
      ctx.fill();
      ctx.stroke();
    }
  });
  return [...GEM_ELEMENTS];
}

/** Mounts the preview canvas into `root` (dev and test builds only, `?ff=gemBurstPreview`). */
export function mountGemBurstPreview(root: HTMLElement): void {
  const canvas = document.createElement('canvas');
  canvas.id = 'gem-burst-preview';
  canvas.width = PREVIEW_CELL * GEM_ELEMENTS.length;
  canvas.height = PREVIEW_CELL;
  root.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  if (ctx) canvas.dataset.elements = drawGemBurstPreview(ctx).join(',');
}
