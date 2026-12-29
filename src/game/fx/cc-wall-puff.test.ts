/** The dust puff of a wall bounce sits on the wall the hero really hit: positions from a real sim bounce, real frame path. */
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, arcadePlayfield, characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase,
  ROUND_TIMER_TICKS, step, type MatchSetup, type SimWorld,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { makePaint } from './cc-view-painters-testkit';
import { GRIT_COLOR, onTeam, PUFF_COLOR, visitHero } from './cc-view-painters';

const PF = arcadePlayfield();
const W = 80;
const H = 80;
const MAX_X = PF.x + PF.w - W;
const MAX_Y = PF.y + PF.h - H;
const MID_Y = PF.y + 140;
/** A heavy hit's knock-back: 224 Q4, 14 px on the first tick. */
const HEAVY = 224;
const world = (field: number): number => ARCADE_WORLD_BASE + field;
const hero = (id: number, field: number): number => id * ARCADE_E + field;
const still = (): number => 1;

interface Puff { x: number; y: number; dir: number; left: number; right: number; top: number; bottom: number }

/** A real fight: team 0 (id 0) is the foe, team 1 (id 1) the hero that bounces. */
function fight(foe: [number, number], at: [number, number], reducedMotion = false) {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w: SimWorld = createMatch(setup);
  const a = w.state.arcade;
  a[world(ArcadeW.round)] = 1;
  a[world(ArcadeW.phase)] = RoundPhase.fight;
  a[world(ArcadeW.phaseUntil)] = 0;
  a[world(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  a[world(ArcadeW.stage)] = 0;
  a[world(ArcadeW.patchCount)] = 0;
  const s = w.state;
  [s.x[0], s.y[0]] = foe;
  [s.x[1], s.y[1]] = at;
  [s.px[0], s.py[0]] = foe;
  [s.px[1], s.py[1]] = at;
  s.hp[0] = s.hp[1] = 100_000;
  const view = createRenderView(w);
  const { s: paint, arena } = makePaint({ view });
  paint.reducedNow = reducedMotion;

  /** One drawn frame of the current tick, `part` of the way from the last tick's position. */
  let part = 1;
  const draw = (): void => {
    paint.tick = paint.fracTick = view.tick;
    paint.usedParts = paint.usedSegs = paint.nPuff = paint.nRows = 0;
    view.forEachCharacter((c) => { onTeam(paint, c); });
    view.forEachCharacter((c) => { visitHero(paint, c, still, () => part); });
  };
  /** Sends the hero flying as a hit does: knock-back speed, plus hit-stun unless `stunned` is false (a lunge). */
  const fly = (vx: number, vy: number, stunned = true): void => {
    a[hero(1, ArcadeE.kbVx)] = vx;
    a[hero(1, ArcadeE.kbVy)] = vy;
    if (stunned) a[hero(1, ArcadeE.stunUntil)] = (a[world(ArcadeW.gameTick)] ?? 0) + 60;
  };
  /** Steps and draws until a puff starts (`cmd` is the foe's press on the first tick); undefined when none does. */
  const bounce = (cmd = 0, ticks = 60): Puff | undefined => {
    for (let t = 0; t < ticks; t++) {
      step(w, [t === 0 ? cmd : 0, 0]);
      const before = paint.sPuff;
      draw();
      if (paint.sPuff > before) {
        const b = paint.box; // the last hero drawn is the one that flew (id 1)
        return { x: paint.puffX[1] ?? 0, y: paint.puffY[1] ?? 0, dir: paint.puffDir[1] ?? 0, left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h };
      }
    }
    return undefined;
  };
  const puffs = (): { frame: string; x: number; y: number; sx: number; alpha: number }[] =>
    arena.imgs.filter((i) => i.visible && (i.tint === PUFF_COLOR || i.tint === GRIT_COLOR)).map(({ frame, x, y, sx, alpha }) => ({ frame, x, y, sx, alpha }));
  const between = (p: number): void => { part = p; };
  return { w, paint, draw, between, fly, bounce, puffs, kb: (): [number, number] => [a[hero(1, ArcadeE.kbVx)] ?? 0, a[hero(1, ArcadeE.kbVy)] ?? 0] };
}

/** The puff is on a side edge of the drawn hero, low on the body. */
function onRight(p: Puff | undefined): void {
  expect(p).toBeDefined();
  if (!p) return;
  expect(p.x).toBeCloseTo(p.right, 0);
  expect(p.y).toBeCloseTo(p.top + (p.bottom - p.top) * 0.8, 0);
  expect(p.dir).toBe(1);
}
function onLeft(p: Puff | undefined): void {
  expect(p).toBeDefined();
  if (!p) return;
  expect(p.x).toBeCloseTo(p.left, 0);
  expect(p.y).toBeCloseTo(p.top + (p.bottom - p.top) * 0.8, 0);
  expect(p.dir).toBe(-1);
}

describe('wall-bounce puff', () => {
  it('a real shot that drives the hero into the right wall puffs on its right edge, away from the shooter', () => {
    const f = fight([MAX_X - 300, MID_Y], [MAX_X - 4, MID_Y]);
    onRight(f.bounce(Cmd.secondary, 150)); // fiara's fireball
  });

  it('the left wall puffs on the left edge', () => {
    const f = fight([PF.x + 600, MID_Y], [PF.x + 40, MID_Y]);
    f.fly(-HEAVY, 0);
    onLeft(f.bounce());
    expect(f.kb()[0]).toBeGreaterThan(0);
  });

  it('a hero thrown past its foe into the wall puffs on the wall side, not the foe side', () => {
    const f = fight([MAX_X - 90, MID_Y], [MAX_X - 130, MID_Y]);
    f.fly(HEAVY + 96, 0);
    const p = f.bounce();
    onRight(p);
    expect(f.w.state.x[0]).toBeLessThan(f.w.state.x[1] ?? 0);
  });

  it('the foe pressed against that wall does not move the puff', () => {
    const f = fight([MAX_X, MID_Y], [MAX_X - 100, MID_Y]);
    f.fly(2 * HEAVY, 0); // hard enough to reach the wall through the push-apart
    onRight(f.bounce());
  });

  it('a frame drawn between two ticks still puts the puff on the wall, not short of it', () => {
    const f = fight([MAX_X - 400, MID_Y], [MAX_X - 20, MID_Y]);
    f.between(0.1);
    f.fly(HEAVY, 0);
    expect(f.bounce()?.x).toBeCloseTo(PF.x + PF.w, 0);
  });

  it('a hero already flush on the wall, hit into it, still puffs there', () => {
    const f = fight([MAX_X - 400, MID_Y], [MAX_X, MID_Y]);
    f.fly(HEAVY, 0);
    onRight(f.bounce());
  });

  it('a flush hero with the foe overlapping it (pushed apart on the same tick) puffs on the wall', () => {
    const f = fight([MAX_X - 40, MID_Y], [MAX_X, MID_Y]);
    f.fly(HEAVY, 0);
    onRight(f.bounce());
  });

  it('a hero sliding along the top edge into the right wall puffs on the right, not the top', () => {
    const f = fight([MAX_X - 500, MID_Y], [MAX_X - 40, PF.y]);
    f.fly(HEAVY, 0);
    onRight(f.bounce());
  });

  it.each([
    ['top', PF.y + 30, -HEAVY],
    ['bottom', MAX_Y - 30, HEAVY],
  ])('the %s wall puffs on that edge of the hero, at its middle', (wall, y, vy) => {
    const f = fight([PF.x + 300, MID_Y], [PF.x + 900, y]);
    f.fly(0, vy);
    const p = f.bounce();
    expect(p).toBeDefined();
    if (!p) return;
    expect(p.y).toBeCloseTo(wall === 'top' ? p.top : p.bottom, 0);
    expect(p.x).toBeCloseTo((p.left + p.right) / 2, 0);
    expect(p.dir).toBe(0);
    expect(new Set(f.puffs().map((i) => i.x)).size).toBeGreaterThan(3);
  });

  // The floor is where the action bar starts and the ceiling is under the health rows: the dust stays between them.
  it.each([
    ['top', false, PF.y + 30, -HEAVY],
    ['bottom', false, MAX_Y - 30, HEAVY],
    ['top', true, PF.y + 30, -HEAVY],
    ['bottom', true, MAX_Y - 30, HEAVY],
  ])('the %s wall dust stays on the play side for its whole life, touching the wall (Reduce motion %s)', (wall, reduced, y, vy) => {
    const f = fight([PF.x + 300, MID_Y], [PF.x + 900, y], reduced);
    f.fly(0, vy);
    const start = f.bounce();
    expect(start).toBeDefined();
    const edge = start?.y ?? 0;
    let frames = 0;
    for (let cloud = f.puffs().filter((p) => p.frame === 'mote'); cloud.length > 0 && frames < 30; cloud = f.puffs().filter((p) => p.frame === 'mote')) {
      // A mote's drawn disc is 13 px of its 32 px cell.
      const gaps = cloud.map((p) => (wall === 'top' ? p.y - p.sx * 13 - edge : edge - p.y - p.sx * 13));
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(-0.01);
      if (frames === 0) expect(Math.min(...gaps)).toBeLessThanOrEqual(1);
      frames++;
      step(f.w, [0, 0]);
      f.draw();
    }
    expect(frames).toBeGreaterThan(3);
  });

  it('a diagonal throw into a corner puffs in that corner', () => {
    const f = fight([PF.x + 600, MID_Y], [PF.x + 20, PF.y + 20]);
    f.fly(-HEAVY, -HEAVY);
    const p = f.bounce();
    expect(p).toBeDefined();
    expect(p?.x).toBeCloseTo(p?.left ?? -1, 0);
    expect(p?.y).toBeCloseTo(p?.top ?? -1, 0);
  });

  // setLunge (lunges, hops, corner push-back) raises the sim's `wallBounced` to forbid a later bounce: no wall was hit.
  it.each([
    ['in mid arena', MID_Y],
    ['along the top edge', PF.y],
  ])('a lunge %s raises the sim flag but draws no puff', (_where, y) => {
    const f = fight([PF.x + 200, MID_Y], [PF.x + 900, y]);
    f.draw();
    f.fly(HEAVY, 0, false);
    f.w.state.arcade[hero(1, ArcadeE.wallBounced)] = 1;
    expect(f.bounce()).toBeUndefined();
    expect(f.paint.sPuff).toBe(0);
  });

  // A hero on a side wall stands on the screen edge: a puff centred on that edge was half off screen, and the soft `puff`
  // gradient could not be seen over a stone hero in a real picture.
  it.each([
    ['left', PF.x + 40, -HEAVY, false],
    ['right', MAX_X - 20, HEAVY, false],
    ['right, Reduce motion', MAX_X - 20, HEAVY, true],
  ])('the %s wall dust is a solid cloud on the play side of the wall, touching it and spread along it', (wall, x, vx, reduced) => {
    const f = fight([PF.x + 700, MID_Y], [x, MID_Y], reduced);
    f.fly(vx, 0);
    expect(f.bounce()).toBeDefined();
    const all = f.puffs();
    const cloud = all.filter((p) => p.frame === 'mote');
    expect(cloud.length).toBeGreaterThanOrEqual(6);
    expect(all.filter((p) => p.frame === 'chip').length).toBeGreaterThanOrEqual(3);
    // A mote's drawn disc is 13 px of its 32 px cell.
    const gaps = cloud.map((p) => (wall === 'left' ? p.x - p.sx * 13 - PF.x : PF.x + PF.w - p.x - p.sx * 13));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(-0.01);
    expect(Math.min(...gaps)).toBeLessThanOrEqual(1);
    const ys = cloud.map((p) => p.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(80);
    expect(Math.max(...cloud.map((p) => p.sx * 26))).toBeGreaterThanOrEqual(44);
    for (const p of cloud) expect(p.alpha).toBeGreaterThanOrEqual(0.75);
  });

  it('Reduce motion keeps the puff where it started', () => {
    const f = fight([MAX_X - 400, MID_Y], [MAX_X - 20, MID_Y], true);
    f.fly(HEAVY, 0);
    onRight(f.bounce());
    const places = (): number[][] => f.puffs().map((p) => [p.x, p.y, p.sx]);
    const first = places();
    expect(first).toHaveLength(10);
    step(f.w, [0, 0]);
    step(f.w, [0, 0]);
    f.draw();
    expect(places()).toEqual(first);
  });
});
