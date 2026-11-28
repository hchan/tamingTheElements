import type Phaser from 'phaser';
import { hash01, toPts } from './grim-fx';
import { CHIP_PLATE_ALPHA } from './terrain-chip-icons';

/** Stone slab base colours per stage (fire, water, earth, air): dark so the word reads over any floor, tinted so the slab belongs to its element. */
const SLAB = [0x2a1510, 0x0f1c2c, 0x2a2118, 0x1c2430] as const;
const DARK = 0x0e0b14;

/** A chamfered rectangle (cut corners, nudged per chip index by hash01: deterministic, no sim state) as flat x,y pairs, origin at the bottom-centre. */
function slabPoints(w: number, h: number, seed: number, cut: number): number[] {
  const j = (k: number): number => hash01(seed * 7 + k, 21) * 2;
  const l = -w / 2;
  const t = -h;
  return [
    l + cut + j(1), t, -l - cut - j(2), t, -l, t + cut * 0.6 + j(3), -l, -cut * 0.6 - j(4),
    -l - cut - j(5), 0, l + cut + j(6), 0, l, -cut * 0.6 - j(7), l, t + cut * 0.6 + j(8),
  ];
}

/**
 * Draws one terrain chip as a small element-themed slab (qa-r38: the chips were plain pills): a chamfered stone plate with a dark halo, the stage-colour
 * rim, and a per-element detail (fire: ember cracks, water: ripple lines, earth: pebbles, air: wind grooves). Origin bottom-centre; `seed` is the chip index.
 */
export function drawChipPlate(
  g: Phaser.GameObjects.Graphics, stage: number, w: number, h: number, rim: number, seed: number, highContrast: boolean,
): void {
  const cut = Math.max(3, Math.round(h * 0.3));
  const pts = slabPoints(w, h, seed, cut);
  const halo = slabPoints(w + 4, h + 4, seed, cut + 1).map((v, k) => (k % 2 === 1 ? v + (v < -h / 2 ? -2 : 2) : v));
  g.clear().fillStyle(DARK, 0.85).fillPoints(toPts(halo), true);
  g.fillStyle(SLAB[stage - 1] ?? DARK, CHIP_PLATE_ALPHA).fillPoints(toPts(pts), true);
  g.lineStyle(highContrast ? 2 : 1.5, rim, 0.9).strokePoints(toPts(pts), true);
  const l = -w / 2 + cut;
  const r = w / 2 - cut;
  const mid = -h / 2;
  const d = 0.35 + hash01(seed * 3 + 11, 22) * 0.2;
  if (stage === 1) {
    // Fire: hot, thick ember cracks running up the plate (orange-yellow, 2 px).
    g.lineStyle(2, 0xffa030, Math.min(1, d + 0.4)).lineBetween(l, -2, l + 4, mid).lineBetween(l + 4, mid, l + 2, -h + 2)
      .lineBetween(r, -2, r - 4, mid + 2).lineBetween(r - 4, mid + 2, r - 2, -h + 2);
  } else if (stage === 2) {
    g.lineStyle(1.5, 0x7fc4ff, d + 0.35).lineBetween(l - 1, -3, l + 3, -4).lineBetween(l + 3, -4, l + 6, -3)
      .lineBetween(r - 6, -h + 3, r - 3, -h + 4).lineBetween(r - 3, -h + 4, r + 1, -h + 3);
  } else if (stage === 3) {
    // Earth: bright dull-gold pebbles, 2-2.5 px radius, round and still (unlike the fire cracks).
    g.fillStyle(0xc8a468, 0.95).fillCircle(l - 1, -3, 2.5).fillCircle(r + 1, -h + 3, 2).fillCircle(r - 2, -2, 2);
  } else {
    g.lineStyle(1.5, 0xc8f0ff, d + 0.35).lineBetween(l - 2, -h + 3, l + 8, -h + 3).lineBetween(r - 8, -3, r + 2, -3);
  }
}
