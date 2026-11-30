import type Phaser from 'phaser';
import { CC_FRAMES } from './cc-fx';
import { hash01 } from './grim-fx';

/** Runtime-painted white atlas for the crowd-control overlay (split from cc-view.ts, move only). */
export const ATLAS_KEY = 'cc-fx';
export const CELL = 32;
const COLS = 3;

type Ctx2D = NonNullable<ReturnType<Phaser.Textures.CanvasTexture['getContext']>>;

function blob(g: Ctx2D, x: number, y: number, r: number, core: number, a: number): void {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, `rgba(255,255,255,${String(a)})`);
  grd.addColorStop(core, `rgba(255,255,255,${String(a * 0.6)})`);
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
function poly(g: Ctx2D, ox: number, oy: number, pts: readonly number[], a = 1): void {
  g.fillStyle = `rgba(255,255,255,${String(a)})`;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i === 0) g.moveTo(ox + (pts[i] ?? 0), oy + (pts[i + 1] ?? 0));
    else g.lineTo(ox + (pts[i] ?? 0), oy + (pts[i + 1] ?? 0));
  }
  g.closePath();
  g.fill();
}

/** One atlas cell in white, centred at (cx, cy): angular grit, soft motes and dust, lumpy muck. Never outlined. */
function paintCell(g: Ctx2D, name: string, cx: number, cy: number): void {
  const h = CELL / 2;
  switch (name) {
    case 'mote': blob(g, cx, cy, h - 3, 0.88, 1); break;
    case 'chip': poly(g, cx, cy, [-7, -3, -1, -8, 6, -4, 8, 3, 1, 8, -5, 5]); poly(g, cx, cy, [-3, -4, 4, -4, 5, 1, -2, 2], 0.45); break;
    case 'muck': blob(g, cx - 4, cy + 1, 10, 0.4, 0.9); blob(g, cx + 5, cy, 8, 0.4, 0.85); blob(g, cx, cy - 3, 7, 0.3, 0.8); break;
    case 'glob': blob(g, cx, cy + 2, 9, 0.55, 1); poly(g, cx, cy, [0, -11, 5, -2, -5, -2], 0.9); break;
    default: blob(g, cx, cy, h - 1, 0.1, 0.65); blob(g, cx + 4, cy - 3, h * 0.55, 0.2, 0.45); break;
  }
}

export function ensureAtlas(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(ATLAS_KEY)) return true;
  const names = [...CC_FRAMES];
  const rows = Math.ceil(names.length / COLS);
  const tex = scene.textures.createCanvas(ATLAS_KEY, COLS * CELL, rows * CELL);
  const g = tex?.getContext();
  if (!tex || !g) return false;
  names.forEach((name, i) => {
    paintCell(g, name, (i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2);
  });
  const img = g.getImageData(0, 0, COLS * CELL, rows * CELL);
  const px = img.data;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const a = px[i + 3] ?? 0;
    if (a === 0) continue;
    px[i + 3] = Math.round(a * (0.72 + 0.28 * hash01(i >> 2, 31)));
    const l = Math.round(205 + 50 * hash01(i >> 2, 32));
    px[i] = Math.min(px[i] ?? 0, l);
    px[i + 1] = Math.min(px[i + 1] ?? 0, l);
    px[i + 2] = Math.min(px[i + 2] ?? 0, l);
  }
  g.putImageData(img, 0, 0);
  names.forEach((name, i) => {
    tex.add(name, 0, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
  });
  tex.refresh();
  return true;
}
