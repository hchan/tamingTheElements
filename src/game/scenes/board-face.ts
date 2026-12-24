import type Phaser from 'phaser';
import { tokenOutline } from '../app/board-draw';

/** Every token face's texture key starts with this. */
export const FACE_KEY_PREFIX = 'board:face:';

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

const mix = (c: number, to: number, t: number): string => {
  const ch = (shift: number): number => Math.round(((c >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return `rgb(${String(ch(16))},${String(ch(8))},${String(ch(0))})`;
};

/** The painted part of a portrait: the installed art has wide transparent margins. */
function paintedBox(img: CanvasImageSource, width: number, height: number): Box {
  const probe = document.createElement('canvas');
  probe.width = width;
  probe.height = height;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, w: width, h: height };
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, width, height).data;
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) <= 64) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: width, h: height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function outlinePath(ctx: CanvasRenderingContext2D, side: 0 | 1, size: number): void {
  const pts = tokenOutline(side);
  const c = size / 2;
  ctx.beginPath();
  if (pts === undefined) ctx.arc(c, c, c - 0.5, 0, Math.PI * 2);
  else pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(c + x * size, c + y * size); else ctx.lineTo(c + x * size, c + y * size); });
  ctx.closePath();
}

/** Composes (once) a token face: the hero's portrait on an element-coloured backing, cut to the side's shape. Undefined without a 2D canvas. */
export function faceTexture(textures: Phaser.Textures.TextureManager, portrait: string, side: 0 | 1, element: number, size: number): string | undefined {
  const key = `${FACE_KEY_PREFIX}${portrait}:${String(side)}:${String(size)}`;
  if (textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const img = textures.get(portrait).getSourceImage() as HTMLImageElement;
  const box = paintedBox(img, img.width, img.height);
  outlinePath(ctx, side, size);
  ctx.save();
  ctx.clip();
  const back = ctx.createRadialGradient(size / 2, size * 0.42, size * 0.05, size / 2, size / 2, size * 0.62);
  // Player two's creatures sit on a pale backing and are drawn larger: dark art inside a deep side colour reads as mud.
  back.addColorStop(0, mix(element, 0xf4ecd8, side === 1 ? 0.85 : 0.45));
  back.addColorStop(1, side === 1 ? mix(element, 0xf4ecd8, 0.5) : mix(element, 0x0a0806, 0.6));
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  const scale = (size * (side === 1 ? 1.17 : 1.02)) / Math.max(box.w, box.h);
  ctx.drawImage(img, box.x, box.y, box.w, box.h, (size - box.w * scale) / 2, (size - box.h * scale) / 2, box.w * scale, box.h * scale);
  outlinePath(ctx, side, size);
  ctx.strokeStyle = mix(element, 0x0a0806, 0.05);
  ctx.lineWidth = Math.max(3, size * 0.09);
  ctx.stroke();
  ctx.restore();
  textures.addCanvas(key, canvas);
  return key;
}
