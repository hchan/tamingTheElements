import { describe, expect, it } from 'vitest';
import {
  GEM_BUFF_TICKS, GEM_DOUBLE_PM, GEM_GIANT_HURTBOX_CAP_PM, GEM_GIANT_SCALE_PM, GEM_SHARD_COUNT, GemFire, GemWater,
} from '../../../data/gems';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import {
  ARCADE_WORLD_BASE, ArcadeW, EntityFlag, EntityKind, GEM_STRIDE, GEM_T, GEM_TEAM_BASE, GemF, GemT, MAX_ENTITIES,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { SUPER_BULLET } from '../ability-info';
import { hasStatus, StatusId } from '../status';
import { skipIntro } from './round-testkit';

const TB = (team: number, f: number): number => GEM_TEAM_BASE + team * GEM_T + f;

/** Puts both fighters on one row, the attacker (id 0) facing east at the victim (id 1) 80 px away, on a stage of kind `stage`. */
function place(w: SimWorld, stage: number): SimWorld {
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = stage;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
  s.hp[1] = 10_000;
  return w;
}
/** A round-1 Arcade duel with the gem block. */
function duel(attacker: string, victim: string, stage: number): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(attacker), xp: 1 }],
    p2: [{ character: characterId(victim), xp: 1 }],
  };
  return place(skipIntro(createMatch(setup, true)), stage);
}
function power(w: SimWorld, team: number, kind: number): void {
  w.state.gems[TB(team, GemT.active)] = kind + 1;
  w.state.gems[TB(team, GemT.until)] = now(w.state) + GEM_BUFF_TICKS;
}
const bullets = (w: SimWorld): number[] => {
  const out: number[] = [];
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0) out.push(i);
  }
  return out;
};
const damageOf = (evs: readonly SimEvent[]): number =>
  evs.filter((e) => e.kind === SimEventKind.damage).reduce((n, e) => n + (e['amount'] as number), 0);
/** Holds the secondary cast until the first damage event; returns the damage dealt. */
function firstHit(w: SimWorld): number {
  for (let t = 0; t < 120; t++) {
    const d = damageOf(step(w, [Cmd.secondary, 0]));
    if (d > 0) return d;
  }
  throw new Error('no hit');
}
/** One secondary cast; returns the id of the single bullet it made. */
function castOnce(w: SimWorld): number {
  step(w, [Cmd.secondary, 0]);
  const b = bullets(w);
  expect(b).toHaveLength(1);
  return b[0] as number;
}

describe('element gems G2: fire', () => {
  it('Double missile doubles the shot size and damage, only on the stage element', () => {
    const base = duel('fiara', 'pax', 1);
    const plain = castOnce(base);
    const dbl = duel('fiara', 'pax', 1);
    power(dbl, 0, GemFire.doubleMissile);
    const id = castOnce(dbl);
    expect(dbl.state.w[id]).toBeCloseTo(((base.state.w[plain] ?? 0) * GEM_DOUBLE_PM) / 1000);
    expect(dbl.state.h[id]).toBeCloseTo(((base.state.h[plain] ?? 0) * GEM_DOUBLE_PM) / 1000);
    expect(dbl.state.hp[id]).toBeCloseTo(((base.state.hp[plain] ?? 0) * GEM_DOUBLE_PM) / 1000);
    const off = duel('fiara', 'pax', 2); // a fire fighter on a water stage gets nothing
    power(off, 0, GemFire.doubleMissile);
    expect(off.state.hp[castOnce(off)]).toBe(base.state.hp[plain]);
  });

  it('Homing shot steers toward a foe off its line; without it the shot misses', () => {
    const plain = duel('fiara', 'pax', 1);
    plain.state.y[1] = 200; plain.state.x[1] = 900;
    for (let t = 0; t < 150; t++) step(plain, [t === 0 ? Cmd.secondary : 0, 0]);
    expect(plain.state.hp[1]).toBe(10_000);
    const homing = duel('fiara', 'pax', 1);
    homing.state.y[1] = 200; homing.state.x[1] = 900;
    power(homing, 0, GemFire.homing);
    const id = castOnce(homing);
    step(homing, [0, 0]);
    expect(homing.state.vy[id]).toBeLessThan(0);
    expect(homing.state.vx[id]).toBe(8);
    let hit = 0;
    for (let t = 0; t < 150 && hit === 0; t++) hit = damageOf(step(homing, [0, 0]));
    expect(hit).toBeCloseTo(14.4927, 3);
  });

  // morblass-sindarosa-fireball-damage-87k-1220: a vertical homing shot first stepped its cross axis (vx 0 -> 0.5), after which
  // the old code read it as a horizontal shot and eased the main axis down toward the foe's slope, so the shot crawled at
  // under 1 px/tick; a Fireball grows 2% a tick without a cap (KNOWN-BUG:fireball-damage-cap-typo) and one such crawl reached 22M damage.
  it('Homing never slows the main axis of a vertical shot (no crawling Fireball)', () => {
    const w = duel('fiara', 'pax', 1);
    power(w, 0, GemFire.homing);
    const id = castOnce(w);
    w.state.vx[id] = 0;
    w.state.vy[id] = -8;
    w.state.dir[id] = 6;
    w.state.x[1] = 700; w.state.y[1] = 100;
    for (let t = 0; t < 12; t++) {
      step(w, [0, 0]);
      expect(w.state.vy[id]).toBe(-8);
    }
    expect(w.state.vx[id]).toBeGreaterThan(0);
  });

  it('Giant scales damage by scalePm but the hurtbox by at most the cap, and expiry restores the size', () => {
    expect(GEM_GIANT_SCALE_PM).toBeGreaterThan(GEM_GIANT_HURTBOX_CAP_PM);
    const dmg0 = firstHit(duel('fiara', 'pax', 1));
    const gd = duel('fiara', 'pax', 1);
    power(gd, 0, GemFire.giant);
    expect(firstHit(gd)).toBeCloseTo((dmg0 * GEM_GIANT_SCALE_PM) / 1000);
    const w = duel('fiara', 'pax', 1);
    const s = w.state;
    step(w, [0, 0]); // places the gems
    s.gems[TB(0, GemT.used)] = 0b011; // only Giant is left to draw
    const [w0, h0] = [s.w[0] ?? 0, s.h[0] ?? 0];
    s.x[0] = (s.gems[GemF.x] ?? 0) - 40;
    s.y[0] = (s.gems[GemF.y] ?? 0) - 40;
    s.x[1] = 0; s.y[1] = 0;
    step(w, [0, 0]);
    expect(s.gems[TB(0, GemT.active)]).toBe(GemFire.giant + 1);
    expect(s.w[0]).toBeCloseTo((w0 * GEM_GIANT_HURTBOX_CAP_PM) / 1000);
    expect(s.h[0]).toBeCloseTo((h0 * GEM_GIANT_HURTBOX_CAP_PM) / 1000);
    expect(s.w[0] ?? 0).toBeLessThan((w0 * GEM_GIANT_SCALE_PM) / 1000);
    for (let i = 0; i < 3; i++) s.gems[i * GEM_STRIDE + GemF.taken] = 1;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.hp[1] = 10_000;
    for (let t = 0; t < GEM_BUFF_TICKS + 2; t++) step(w, [0, 0]);
    expect(s.w[0]).toBeCloseTo(w0);
    expect(s.h[0]).toBeCloseTo(h0);
    expect(s.gems[TB(0, GemT.grown)]).toBe(0);
  });
});

describe('element gems G2: water', () => {
  it('Splitting shards: a hit ends in small uncounted shards that do not split again', () => {
    const w = duel('ishimi', 'pax', 2);
    power(w, 0, GemWater.shards);
    const id = castOnce(w);
    const wide = w.state.w[id] ?? 0;
    for (let t = 0; t < 90 && bullets(w).includes(id); t++) step(w, [0, 0]);
    const shards = bullets(w);
    expect(shards).toHaveLength(GEM_SHARD_COUNT);
    for (const sh of shards) {
      expect(w.state.hitMask[sh]).toBe(SUPER_BULLET);
      expect(w.state.w[sh] ?? 0).toBeLessThan(wide);
    }
    for (let t = 0; t < 120; t++) step(w, [0, 0]);
    expect(bullets(w).length).toBeLessThanOrEqual(GEM_SHARD_COUNT);
    const plain = duel('ishimi', 'pax', 2);
    for (let t = 0; t < 150; t++) step(plain, [t === 0 ? Cmd.secondary : 0, 0]);
    expect(bullets(plain)).toHaveLength(0);
  });

  it('Splitting shards: a shot that reaches max range splits at the arena edge', () => {
    const w = duel('ishimi', 'pax', 2);
    w.state.y[1] = 0;
    power(w, 0, GemWater.shards);
    const id = castOnce(w);
    w.state.x[id] = w.arena.x + w.arena.w - 30;
    let shards = 0;
    for (let t = 0; t < 30 && shards === 0; t++) {
      step(w, [0, 0]);
      shards = bullets(w).filter((b) => w.state.hitMask[b] === SUPER_BULLET).length;
    }
    expect(shards).toBe(GEM_SHARD_COUNT);
  });

  it('Tidal slow slows the victim on a hit, then gives the speed back', () => {
    const w = duel('ishimi', 'pax', 2);
    power(w, 0, GemWater.tidal);
    const v0 = w.state.speed[1] ?? 0;
    firstHit(w);
    expect(hasStatus(w.state, 1, StatusId.superSlow)).toBe(true);
    expect(w.state.speed[1] ?? 0).toBeLessThan(v0);
    for (let t = 0; t < 200; t++) step(w, [0, 0]);
    expect(hasStatus(w.state, 1, StatusId.superSlow)).toBe(false);
    expect(w.state.speed[1]).toBeCloseTo(v0);
    const plain = duel('ishimi', 'pax', 2);
    firstHit(plain);
    expect(hasStatus(plain.state, 1, StatusId.superSlow)).toBe(false);
  });

  it('Bubble guard absorbs exactly one hit', () => {
    const w = duel('fiara', 'ishimi', 2);
    power(w, 1, GemWater.bubble);
    let absorbed = -1;
    for (let t = 0; t < 200 && absorbed < 0; t++) {
      expect(damageOf(step(w, [Cmd.secondary, 0]))).toBe(0);
      if (w.state.gems[TB(1, GemT.active)] === 0) absorbed = t;
    }
    expect(absorbed).toBeGreaterThanOrEqual(0);
    expect(w.state.hp[1]).toBe(10_000); // the absorbed hit took nothing
    let after = 0;
    for (let t = 0; t < 200 && after === 0; t++) after = damageOf(step(w, [Cmd.secondary, 0]));
    expect(after).toBeCloseTo(5.2509, 3); // the next hit lands
  });

  it('replays the same hash after a snapshot restore with a power active', () => {
    const w = duel('fiara', 'pax', 1);
    power(w, 0, GemFire.homing);
    for (let i = 0; i < 20; i++) step(w, [Cmd.secondary, 0]);
    const buf = createSnapshotBuf(w.state);
    snapshot(w.state, buf);
    for (let i = 0; i < 30; i++) step(w, [Cmd.secondary, 0]);
    const h2 = hash(w.state);
    restore(w.state, buf);
    for (let i = 0; i < 30; i++) step(w, [Cmd.secondary, 0]);
    expect(hash(w.state)).toBe(h2);
  });
});
