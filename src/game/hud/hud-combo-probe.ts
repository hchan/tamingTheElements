import type { ComboProbe } from '../platform/test-hook';
import type { ArcadeHudModel, HudRect } from './arcade-hud';
import { overlapsAny, type PlaceOut, type PlaceState } from './combo-anchor';
import { chipBar, chipRect } from './slim-hud';

/** A plain x/y/w/h box (logical px). */
export interface Box { x: number; y: number; w: number; h: number }

/** The drawn box of a text (top-left and displayed size). */
export const textBox = (t: { x: number; y: number; originX: number; originY: number; displayWidth: number; displayHeight: number }): Box => ({
  x: t.x - t.originX * t.displayWidth,
  y: t.y - t.originY * t.displayHeight,
  w: t.displayWidth,
  h: t.displayHeight,
});

/** A copy of a box with only x/y/w/h (drops extra fields). */
export const copyBox = (r: Box): Box => ({ x: r.x, y: r.y, w: r.w, h: r.h });

/** True when the bottom-centre-anchored box (x, y, w, h) overlaps any published HUD avoid rect (the tutorial card). */
export function coveredBy(hudAvoid: HudRect[][], x: number, y: number, w: number, h: number): boolean {
  for (const list of hudAvoid) if (overlapsAny(x, y, w / 2, h, list, list.length, 0)) return true;
  return false;
}

/** The ceiling box of bench chip `i` of `team` (chip plus its bar), passed to `add` as x, y, w, h. */
export function benchChipCeil(team: 0 | 1, i: number, add: (x: number, y: number, w: number, h: number) => void): void {
  const r = chipRect(team, i);
  const bar = chipBar(team, i);
  add(r.x - 2, r.y - 2, r.size + 4, bar.y + bar.lineMax / 2 + 2 - (r.y - 2));
}

/** Everything the probe entry of one visible combo counter reads (all by reference). */
export interface ComboProbeSrc {
  team: 0 | 1;
  combo: ArcadeHudModel['combos'][0 | 1];
  box: Box;
  scale: number;
  alpha: number;
  mode: 'anchored' | 'band';
  out: PlaceOut;
  state: PlaceState;
  trace: { headX: number; headY: number; ax: number; ay: number; s: number; baseX: number; baseY: number };
  lane: Box;
  numberH: number;
  avoid: readonly Box[];
  frame: Box;
  view: Box;
  css: Box;
}

/** One `ComboProbe` entry (test-only; allocates). */
export function comboProbeEntry(p: ComboProbeSrc): ComboProbe {
  const { combo: c, out: o, state: st, trace: tr, mode } = p;
  return {
    team: p.team,
    hits: c.hits,
    live: c.live,
    anchored: c.anchored,
    mode,
    stuck: mode === 'anchored' && o.stuck,
    settled: mode !== 'anchored' || o.settled,
    ...p.box,
    base: { x: tr.baseX, y: tr.baseY },
    target: { x: o.targetX, y: o.targetY },
    scale: p.scale,
    popMax: o.popMax,
    alpha: p.alpha,
    dx: st.dx,
    dy: st.dy,
    ax: tr.ax,
    ay: tr.ay,
    headX: tr.headX,
    headY: tr.headY,
    lane: copyBox(p.lane),
    laneTop: p.lane.y,
    ceil: o.ceil,
    numberH: p.numberH,
    maxSlide: o.maxSlide,
    avoid: p.avoid.map(copyBox),
    frame: copyBox(p.frame),
    view: copyBox(p.view),
    s: tr.s,
    css: p.css,
  };
}
