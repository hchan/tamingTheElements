import type Phaser from 'phaser';
import { hash01 } from './grim-fx';
import { IDLE_FRAMES } from './idle-aura';
import { CELL, paintCell } from './idle-aura-paint';

export const ATLAS_KEY = 'idle-fx';
const COLS = 5;

/** Paints the shared atlas once: white cells with a little deterministic grain, so nothing reads as a flat vector blob. */
export function ensureAtlas(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(ATLAS_KEY)) return true;
  const NAMES = [...IDLE_FRAMES, 'halo'];
  const rows = Math.ceil(NAMES.length / COLS);
  const tex = scene.textures.createCanvas(ATLAS_KEY, COLS * CELL, rows * CELL);
  const g = tex?.getContext();
  if (!tex || !g) return false;
  NAMES.forEach((name, i) => {
    paintCell(g, name, (i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2);
  });
  const img = g.getImageData(0, 0, COLS * CELL, rows * CELL);
  const px = img.data;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const a = px[i + 3] ?? 0;
    if (a === 0) continue;
    const n = hash01(i >> 2, 21);
    px[i + 3] = Math.round(a * (0.72 + 0.28 * n));
    const l = Math.round(205 + 50 * hash01(i >> 2, 22));
    px[i] = Math.min(px[i] ?? 0, l);
    px[i + 1] = Math.min(px[i + 1] ?? 0, l);
    px[i + 2] = Math.min(px[i + 2] ?? 0, l);
  }
  g.putImageData(img, 0, 0);
  NAMES.forEach((name, i) => {
    tex.add(name, 0, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
  });
  tex.refresh();
  return true;
}
