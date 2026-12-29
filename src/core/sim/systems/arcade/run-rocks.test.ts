import { describe, expect, it } from 'vitest';
import { RUN_CONTACT_GAP_PX, RUN_EDGE_PX } from '../../../data/arcade';
import { runCornered } from '../../../agents/scripted-ai/arcade';
import { inFight } from '../../clock';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { isRunning, runDirection, runsAway } from './run-move';
import { stageOf } from './terrain';
import { AIR, duel, EARTH, FIRE, IDLE, patches, PF, setup, terrain, WATER, type Rect } from './terrain-testkit';

// A run goes round the rocks of an earth stage (FUN-DESIGN 2.29, idea run-stops-at-earth-rocks-1229, SIM_VERSION 193).
// Before it the run kept pushing at the rock and stood there for the rest of its time.

const RIGHT = PF.x + PF.w;
const BOTTOM = PF.y + PF.h;

interface Track { x: number[]; y: number[]; turns: number; still: number }

/** `p1` at (`x`, `y`) and an idle `p2` at (`fx`, `fy`) on an earth stage with `rocks`; p1 has pressed Run. */
function scene(p1: string, x: number, y: number, p2: string, fx: number, fy: number, rocks: readonly Rect[], stage = EARTH): SimWorld {
  const w = duel(p1, p2);
  const s = w.state;
  s.x[0] = x; s.y[0] = y; s.x[1] = fx; s.y[1] = fy;
  terrain(w, stage, rocks);
  return w;
}

/** Presses Run, then keeps the run going for `n` ticks; `turns` counts reversals on either axis, `still` the last still ticks. */
function go(w: SimWorld, n = 500): Track {
  const s = w.state;
  const t: Track = { x: [], y: [], turns: 0, still: 0 };
  let lx = 0;
  let ly = 0;
  for (let i = 0; i < n; i++) {
    const x = s.x[0] ?? 0;
    const y = s.y[0] ?? 0;
    step(w, i === 0 ? [Cmd.run, 0] : IDLE);
    s.arcade[ArcadeE.runUntil] = 1e6; // longer than a real run, so the end of the way is seen
    const dx = Math.sign((s.x[0] ?? 0) - x);
    const dy = Math.sign((s.y[0] ?? 0) - y);
    if (dx * lx < 0) t.turns++;
    if (dy * ly < 0) t.turns++;
    lx = dx || lx;
    ly = dy || ly;
    t.still = dx === 0 && dy === 0 ? t.still + 1 : 0;
    t.x.push(s.x[0] ?? 0);
    t.y.push(s.y[0] ?? 0);
  }
  return t;
}

const at = (w: SimWorld, id: number): { x: number; y: number; w: number; h: number } =>
  ({ x: w.state.x[id] ?? 0, y: w.state.y[id] ?? 0, w: w.state.w[id] ?? 0, h: w.state.h[id] ?? 0 });

function inContact(w: SimWorld): boolean {
  const a = at(w, 0);
  const b = at(w, 1);
  const g = RUN_CONTACT_GAP_PX;
  return a.x + a.w + g >= b.x && a.x <= b.x + b.w + g && a.y + a.h + g >= b.y && a.y <= b.y + b.h + g;
}

const overRock = (rocks: readonly Rect[], x: number, y: number, w: number, h: number): boolean =>
  rocks.some((r) => x < r[0] + r[2] && r[0] < x + w && y < r[1] + r[3] && r[1] < y + h);

/** Where p1's run is heading from where it stands: contact, or the edges away from the foe (the design rule, written out again). */
function goalOf(w: SimWorld): (x: number, y: number) => boolean {
  const a = at(w, 0);
  const b = at(w, 1);
  if (!runsAway(w.state, 0)) {
    const g = RUN_CONTACT_GAP_PX;
    return (x, y) => x + a.w + g >= b.x && x <= b.x + b.w + g && y + a.h + g >= b.y && y <= b.y + b.h + g;
  }
  const dx = b.x + b.w / 2 - a.x - a.w / 2;
  const dy = b.y + b.h / 2 - a.y - a.h / 2;
  const sx = Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : -Math.sign(dx);
  const sy = Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : -Math.sign(dy);
  return (x, y) =>
    (sx === 0 || (sx < 0 ? x - PF.x : RIGHT - x - a.w) < RUN_EDGE_PX) && (sy === 0 || (sy < 0 ? y - PF.y : BOTTOM - y - a.h) < RUN_EDGE_PX);
}

/** Independent of the planner: floods the whole-pixel places p1 can walk to and says whether one of them is the goal. */
function wayExists(w: SimWorld, rocks: readonly Rect[]): boolean {
  const a = at(w, 0);
  const goal = goalOf(w);
  const cols = PF.w - a.w + 1;
  const rows = PF.h - a.h + 1;
  const seen = new Uint8Array(cols * rows);
  const open: number[] = [];
  const visit = (x: number, y: number): void => {
    const c = x - PF.x;
    const r = y - PF.y;
    if (c < 0 || r < 0 || c >= cols || r >= rows || seen[r * cols + c] === 1 || overRock(rocks, x, y, a.w, a.h)) return;
    seen[r * cols + c] = 1;
    open.push(r * cols + c);
  };
  for (const x of [Math.floor(a.x), Math.ceil(a.x)]) for (const y of [Math.floor(a.y), Math.ceil(a.y)]) visit(x, y);
  for (let k = open.pop(); k !== undefined; k = open.pop()) {
    const x = (k % cols) + PF.x;
    const y = Math.floor(k / cols) + PF.y;
    if (goal(x, y)) return true;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  return false;
}

const ROCK: Rect = [500, 340, 100, 140];

describe('a run and one rock', () => {
  it('Run Away goes round a rock on its way to the edge', () => {
    const w = scene('fiara', 700, 380, 'curomo', 1000, 380, [ROCK]);
    const t = go(w);
    expect((w.state.x[0] ?? 0) - PF.x).toBeLessThan(RUN_EDGE_PX);
    expect(t.turns).toBeLessThanOrEqual(1);
  });

  it('Run Towards goes round a rock to a foe right behind it, and stops at contact', () => {
    const w = scene('brazgor', 250, 350, 'curomo', 604, 370, [ROCK]);
    const t = go(w);
    expect(inContact(w)).toBe(true);
    expect(t.still).toBeGreaterThan(100);
    expect(t.turns).toBeLessThanOrEqual(1);
  });

  it.each(['fiara', 'brazgor'])('an exact tie between the two sides picks one and keeps it (%s)', (hero) => {
    const w = scene(hero, 0, 0, 'curomo', 0, 0, [ROCK]);
    const s = w.state;
    const away = runsAway(s, 0);
    const mid = ROCK[1] + ROCK[3] / 2;
    s.x[0] = away ? 640 : 300; s.y[0] = mid - (s.h[0] ?? 0) / 2;
    s.x[1] = away ? 1000 : 800; s.y[1] = mid - (s.h[1] ?? 0) / 2;
    const y0 = s.y[0];
    const t = go(w);
    if (away) expect(s.x[0] - PF.x).toBeLessThan(RUN_EDGE_PX);
    else expect(inContact(w)).toBe(true);
    // One side only: never both above and below the line it started on.
    expect(t.y.some((y) => y < y0) && t.y.some((y) => y > y0)).toBe(false);
  });

  it('keeps its side while the foe steps up and down across the tie', () => {
    const w = scene('brazgor', 200, 346, 'curomo', 800, 382, [ROCK]);
    const s = w.state;
    step(w, [Cmd.run, 0]);
    let turns = 0;
    let last = 0;
    for (let i = 0; i < 200 && !inContact(w); i++) {
      s.arcade[ArcadeE.runUntil] = 1e6;
      const y = s.y[0] ?? 0;
      step(w, [0, i % 8 < 4 ? Cmd.up : Cmd.down]);
      const d = Math.sign((s.y[0] ?? 0) - y);
      if (d * last < 0) turns++;
      last = d || last;
    }
    expect(inContact(w)).toBe(true);
    expect(turns).toBeLessThanOrEqual(2);
  });

  it('takes the open side when the gap between the rock and the arena edge is too small', () => {
    const near: Rect = [500, PF.y + 80, 100, 140]; // 80 px of room above, less than Brazgor's height
    const w = scene('brazgor', 250, PF.y + 20, 'curomo', 800, PF.y + 20, [near]);
    expect(w.state.h[0] ?? 0).toBeGreaterThan(80);
    go(w);
    expect(inContact(w)).toBe(true);
  });

  it('Run Away gets past a rock beside the edge it runs along', () => {
    const w = scene('fiara', 700, PF.y, 'curomo', 1000, PF.y, [[500, PF.y, 100, 160]]);
    go(w);
    expect((w.state.x[0] ?? 0) - PF.x).toBeLessThan(RUN_EDGE_PX);
  });

  it('stands when truly cornered, and does not shake there', () => {
    const w = scene('fiara', PF.x, PF.y, 'curomo', 120, 320, [[200, 280, 100, 100]]);
    expect(runDirection(w, 0, 1)).toBe(-1);
    const t = go(w, 60);
    expect(t.still).toBe(60);
  });

  it('stands at contact beside a rock instead of circling it', () => {
    const w = scene('brazgor', 300, 350, 'curomo', 0, 0, [[440, 480, 100, 100]]);
    w.state.x[1] = 300 + (w.state.w[0] ?? 0) + RUN_CONTACT_GAP_PX;
    w.state.y[1] = 350;
    expect(runDirection(w, 0, 1)).toBe(-1);
    expect(go(w, 60).still).toBeGreaterThan(50);
  });

  it('goes to the nearest place and stands there when the foe is out of reach inside a rock', () => {
    const big: Rect = [600, 320, 160, 160];
    const w = scene('kindrel', 250, 380, 'quarrak', 0, 0, [big]);
    w.state.x[1] = 680 - (w.state.w[1] ?? 0) / 2;
    w.state.y[1] = 400 - (w.state.h[1] ?? 0) / 2;
    const t = go(w);
    expect(t.still).toBeGreaterThan(200);
    expect(t.turns).toBeLessThanOrEqual(1);
    expect(overRock([big], at(w, 0).x, at(w, 0).y, at(w, 0).w, at(w, 0).h)).toBe(false);
  });

  it('a turn back into the run drops the old speed and ramps up, not at full speed at once', () => {
    const w = scene('fiara', 700, 380, 'curomo', 1000, 380, [ROCK]);
    const s = w.state;
    for (let i = 0; i < 10; i++) step(w, [Cmd.right, 0]);
    const full = s.vx[0] ?? 0;
    expect(full).toBeGreaterThan(0);
    step(w, [Cmd.run, 0]);
    expect(s.vx[0] ?? 0).toBeLessThanOrEqual(0);
    expect(s.vx[0] ?? 0).toBeGreaterThan(-full);
    step(w, IDLE);
    step(w, IDLE);
    expect(Math.max(Math.abs(s.vx[0] ?? 0), Math.abs(s.vy[0] ?? 0))).toBeGreaterThanOrEqual(full);
  });

  it('a dash in a run follows the way round, not the rock', () => {
    const w = scene('fiara', 600, 380, 'curomo', 1000, 380, [ROCK]); // touching the rock
    step(w, [Cmd.run, 0]);
    const y0 = w.state.y[0] ?? 0;
    step(w, [Cmd.dash, 0]);
    expect(w.state.arcade[ArcadeE.dashUntil] ?? 0).toBeGreaterThan(0);
    expect(w.state.vx[0]).toBe(0);
    expect(w.state.vy[0]).not.toBe(0);
    for (let i = 0; i < 4; i++) step(w, IDLE);
    expect(Math.abs((w.state.y[0] ?? 0) - y0)).toBeGreaterThan(20);
  });
});

describe('what the rocks do not change', () => {
  it('an earth hero runs through rocks as if there were none', () => {
    const paths = [[ROCK], []].map((rocks) => go(scene('quarrak', 250, 380, 'curomo', 1000, 380, rocks), 100));
    expect(paths[0]).toEqual(paths[1]);
  });

  it.each([['fire', FIRE], ['water', WATER], ['air', AIR]] as const)('on the %s stage a run goes straight over the same patch', (_name, stage) => {
    const w = scene('kindrel', 250, 380, 'curomo', 1000, 0, [ROCK], stage);
    w.state.y[1] = 380 + ((w.state.h[0] ?? 0) - (w.state.h[1] ?? 0)) / 2;
    const t = go(w, 100);
    expect(new Set(t.y).size).toBe(1);
    expect(t.x[99]).toBeGreaterThan(600);
  });

  it('a rock far from the way leaves every step as it was', () => {
    const paths = [[[1500, 480, 100, 100] as Rect], []].map((rocks) => go(scene('fiara', 700, 280, 'curomo', 1000, 280, rocks), 150));
    expect(paths[0]).toEqual(paths[1]);
  });
});

/** Seeds whose fight starts on an earth stage. */
function earthMatches(hero: string, seeds: number): SimWorld[] {
  const out: SimWorld[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const w = createMatch(setup([hero], ['sindarosa'], seed));
    step(w, IDLE);
    if (stageOf(w.state) !== EARTH) continue;
    for (let i = 0; i < 1000 && !inFight(w.state); i++) step(w, IDLE);
    out.push(w);
  }
  return out;
}

describe('real earth stages, one Run press from the start spot', () => {
  it.each(['fiara', 'brazgor', 'kindrel', 'nykra', 'wispera'])('%s is never held at a rock while a way round exists', (hero) => {
    const worlds = earthMatches(hero, 200);
    expect(worlds.length).toBeGreaterThan(30);
    const held: string[] = [];
    for (const w of worlds) {
      const s = w.state;
      step(w, [Cmd.run, 0]);
      let still = 0;
      for (let i = 0; i < 400 && isRunning(s, 0); i++) {
        const { x, y } = at(w, 0);
        const done = goalOf(w)(x, y);
        step(w, IDLE);
        still = !done && s.x[0] === x && s.y[0] === y ? still + 1 : 0;
        if (still === 10 && wayExists(w, patches(w))) held.push(`at ${String(x)},${String(y)} rocks ${JSON.stringify(patches(w))}`);
      }
    }
    expect(held).toEqual([]);
  });
});

describe('the computer opponent reads the same edge rule', () => {
  it('while runCornered says there is room, a ranged hero on a real rock layout has a way to go or none exists', () => {
    const worlds = earthMatches('fiara', 60);
    expect(worlds.length).toBeGreaterThan(8);
    let open = 0;
    let cornered = 0;
    for (const w of worlds) {
      const s = w.state;
      const rocks = patches(w);
      const { w: bw, h: bh } = at(w, 0);
      for (let x = PF.x; x <= RIGHT - bw; x += (PF.w - bw) / 12) {
        for (let y = PF.y; y <= BOTTOM - bh; y += (PF.h - bh) / 6) {
          if (overRock(rocks, x, y, bw, bh)) continue;
          s.x[0] = x;
          s.y[0] = y;
          const self = { ...at(w, 0) } as Parameters<typeof runCornered>[0];
          const opp = { ...at(w, 1) } as Parameters<typeof runCornered>[1];
          const there = goalOf(w)(x, y);
          expect(runCornered(self, opp, PF)).toBe(there);
          if (there) { cornered++; continue; }
          open++;
          if (runDirection(w, 0, 1) < 0) expect(wayExists(w, rocks)).toBe(false);
        }
      }
    }
    expect(open).toBeGreaterThan(300);
    expect(cornered).toBeGreaterThan(5);
  });
});
