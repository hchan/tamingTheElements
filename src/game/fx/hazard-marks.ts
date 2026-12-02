import type Phaser from 'phaser';
import { columnMarks, type EdgeCue } from './hazard-look';

/** Pure-draw mark helpers for the hazard view (chevrons, edge cues, countdown bar); split from hazard-view.ts, no behaviour change. */
export type Gfx = Phaser.GameObjects.Graphics;
/** A bold chevron on the view edge pointing outward at the off-screen part of the hazard (dark rim under a pale core). */
export function edgeChevron(g: Gfx, view: { x: number; y: number; width: number; height: number }, cue: EdgeCue, light: number, alpha: number): void {
  const s = 22;
  const [ux, uy] = cue.side === 'left' ? [-1, 0] : cue.side === 'right' ? [1, 0] : cue.side === 'top' ? [0, -1] : [0, 1];
  const ax = ux === 0 ? cue.pos : ux < 0 ? view.x + 10 : view.x + view.width - 10;
  const ay = uy === 0 ? cue.pos : uy < 0 ? view.y + 10 : view.y + view.height - 10;
  for (const off of [0, 1]) {
    const bx = ax - ux * (off * 16 + s);
    const by = ay - uy * (off * 16 + s);
    for (const [lw, c, a] of [[10, 0x0a0806, 0.6 * alpha], [5, light, alpha]] as const) {
      g.lineStyle(lw, c, a)
        .lineBetween(bx + uy * s - ux * 0, by + ux * s - uy * 0, ax - ux * off * 16, ay - uy * off * 16)
        .lineBetween(ax - ux * off * 16, ay - uy * off * 16, bx - uy * s, by - ux * s);
    }
  }
}

/** Large arrows on both side edges of a lane pointing `dir`: the warning's unmissable direction cue (also reads at phone size). */
export function edgeArrows(g: Gfx, x: number, y: number, w: number, h: number, dir: number, light: number, alpha: number, calm = false): void {
  const size = Math.min(46, h / 5);
  // `calm` (the gale): one arrow per side, not three, so the long lane does not read as a ladder of marks.
  const rows = calm ? [y + h * 0.5] : [y + h * 0.25, y + h * 0.5, y + h * 0.75];
  for (const ex of [x + 40, x + w - 40]) {
    for (const cy of rows) {
      for (const [lw, c, a] of [[9, 0x0a0806, 0.5 * alpha], [5, light, 0.9 * alpha]] as const) {
        g.lineStyle(lw, c, a).lineBetween(ex - dir * size, cy - size, ex, cy).lineBetween(ex, cy, ex - dir * size, cy + size);
      }
    }
  }
}

/**
 * Countdown for the tide and gust warning: a bar along the lane's centre that fills from the upwind edge toward `dir` as the
 * strike nears (full at the strike), on a dark rim so it reads on blue water and pale ice alike, with a bright head.
 */
export function tideCountdown(g: Gfx, x: number, y: number, w: number, h: number, dir: number, pr: number, light: number, alpha: number): void {
  const bh = 16;
  const by = y + h / 2 - bh / 2;
  const bx = x + 90;
  const bw = w - 180;
  const fill = bw * pr;
  g.fillStyle(0x0a0e14, 0.55 * alpha).fillRect(bx - 4, by - 4, bw + 8, bh + 8);
  g.fillStyle(light, 0.9 * alpha).fillRect(dir > 0 ? bx : bx + bw - fill, by, fill, bh);
  g.fillStyle(0xffffff, 0.95 * alpha).fillRect(dir > 0 ? bx + fill - 4 : bx + bw - fill, by - 3, 4, bh + 6);
}

const ROCK_CHEVRON_STYLE = [[8, 0x0a0806, 0.7], [4, 0xffd9b0, 0.9]] as const;

/** A row of 5 big (28 px) falling-rock chevrons centred on `cx` over `span` px at `y`, dark rim under an amber-white core; `drop` slides them down 0..23 px. Returns 5. */
export function rockChevrons(g: Gfx, cx: number, y: number, span: number, pa: number, drop: number): number {
  const arm = 14;
  for (const [lw, c, a] of ROCK_CHEVRON_STYLE) {
    g.lineStyle(lw, c, a * Math.max(0.9, pa));
    for (let i = 0; i < 5; i++) {
      const mx = cx - span / 2 + (span * i) / 4;
      g.lineBetween(mx - arm, y + drop - arm * 0.6, mx, y + drop + arm * 0.6).lineBetween(mx, y + drop + arm * 0.6, mx + arm, y + drop - arm * 0.6);
    }
  }
  return 5;
}

/** Chevrons pointing `dir` (+1 right, -1 left) across the box, rows `row` px apart; returns how many were drawn. */
export function chevrons(g: Gfx, x: number, y: number, w: number, h: number, dir: number, shift: number, color: number, alpha: number, halo = false): number {
  const gap = 72;
  const row = Math.min(90, Math.max(40, h / 3));
  const arm = 11;
  let n = 0;
  // `halo` strikes: a dark outline pass under a bright core, so the marks read on blue water and on pale ice alike.
  for (const [width, c, a] of halo ? ([[8, 0x0a0806, 0.55 * alpha], [4, color, alpha]] as const) : ([[3, color, alpha]] as const)) {
    n = 0;
    g.lineStyle(width, c, a);
    chevronPass(g, x, y, w, h, dir, shift, gap, row, arm, () => { n++; });
  }
  return n;
}

export function chevronPass(g: Gfx, x: number, y: number, w: number, h: number, dir: number, shift: number, gap: number, row: number, arm: number, count: () => void): void {
  for (let cy = y + row / 2; cy < y + h; cy += row) {
    const stagger = (Math.round((cy - y) / row) % 2) * (gap / 2);
    for (let cx = x + ((shift + stagger) % gap); cx < x + w; cx += gap) {
      g.lineBetween(cx - dir * arm, cy - arm, cx, cy).lineBetween(cx, cy, cx - dir * arm, cy + arm);
      count();
    }
  }
}

/** A column of ^ (`up`) or v marks at `xc` inside [y, y + h): dark rim under a bright core, scrolling via `shift`; returns how many. */
export function vChevrons(g: Gfx, xc: number, y: number, h: number, up: boolean, shift: number, core: number, alpha: number): number {
  const arm = 12;
  const ys = columnMarks(y + arm, h - 2 * arm, 64, shift);
  const d = up ? -1 : 1;
  for (const [lw, c, a] of [[9, 0x0a0806, 0.5 * alpha], [5, core, 0.9 * alpha]] as const) {
    g.lineStyle(lw, c, a);
    for (const cy of ys) g.lineBetween(xc - arm, cy - d * arm * 0.6, xc, cy + d * arm * 0.6).lineBetween(xc, cy + d * arm * 0.6, xc + arm, cy - d * arm * 0.6);
  }
  return ys.length;
}
