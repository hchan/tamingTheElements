import { describe, expect, it } from 'vitest';
import {
  GEM_BUFF_TICKS, GEM_GUST_PULL_PX, GEM_QUAKE_STUN_TICKS, GEM_SKIN_PM, GEM_SLIPSTREAM_EVERY, GEM_TAILWIND_PM, GemAir, GemEarth,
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
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, cooldownIdx, EntityFlag, EntityKind, GEM_T, GEM_TEAM_BASE, GemT, MAX_ENTITIES,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const TB = (team: number, f: number): number => GEM_TEAM_BASE + team * GEM_T + f;

/** An Arcade duel on a stage of kind `stage` (3 earth, 4 air), fighter 0 facing east at fighter 1, 80 px away. */
function duel(attacker: string, victim: string, stage: number): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(attacker), xp: 1 }],
    p2: [{ character: characterId(victim), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup, true));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = stage;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
  s.hp[1] = 10_000;
  return w;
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

describe('element gems G3: earth', () => {
  it('Rolling boulder pierces the foe once; a plain shot ends on its hit', () => {
    const w = duel('rokcore', 'pax', 3);
    power(w, 0, GemEarth.boulder);
    step(w, [Cmd.secondary, 0]);
    const id = bullets(w)[0] as number;
    let hits = 0;
    let aliveAfterHit = false;
    for (let t = 0; t < 40; t++) {
      const d = damageOf(step(w, [0, 0]));
      if (d > 0) hits++;
      if (d > 0 && bullets(w).includes(id)) aliveAfterHit = true;
    }
    expect(aliveAfterHit).toBe(true);
    expect(hits).toBe(1); // it hit once and did not hit again while overlapping
    const plain = duel('rokcore', 'pax', 3);
    step(plain, [Cmd.secondary, 0]);
    const pid = bullets(plain)[0] as number;
    let ended = false;
    for (let t = 0; t < 40 && !ended; t++) {
      if (damageOf(step(plain, [0, 0])) > 0) ended = !bullets(plain).includes(pid);
    }
    expect(ended).toBe(true);
    const off = duel('rokcore', 'pax', 1); // wrong stage element: nothing
    power(off, 0, GemEarth.boulder);
    step(off, [Cmd.secondary, 0]);
    const oid = bullets(off)[0] as number;
    for (let t = 0; t < 40; t++) step(off, [0, 0]);
    expect(off.state.hitMask[oid]).toBe(0);
  });

  it('Stone skin cuts the damage taken by the permille; the attacker is unchanged', () => {
    const base = firstHit(duel('fiara', 'pax', 3));
    const w = duel('fiara', 'pax', 3);
    power(w, 1, GemEarth.skin);
    expect(firstHit(w)).toBeCloseTo((base * GEM_SKIN_PM) / 1000);
    const wrongTeam = duel('fiara', 'pax', 3);
    power(wrongTeam, 0, GemEarth.skin); // the attacker's team holds it: no effect on the victim
    expect(firstHit(wrongTeam)).toBeCloseTo(base);
  });

  it('Quake step staggers a close foe when a dash ends, not a far one nor without the power', () => {
    const stunUntil = (w: SimWorld): number => w.state.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0;
    const run = (stage: number, kind: number, foeX: number): SimWorld => {
      const w = duel('rokcore', 'pax', stage);
      w.state.x[1] = foeX;
      power(w, 0, kind);
      w.state.arcade[0 * ARCADE_E + ArcadeE.dashUntil] = now(w.state) + 3;
      for (let t = 0; t < 4; t++) step(w, [0, 0]);
      return w;
    };
    const w = run(3, GemEarth.quake, 580);
    expect(stunUntil(w)).toBeGreaterThan(now(w.state));
    expect(stunUntil(w) - now(w.state)).toBeLessThanOrEqual(GEM_QUAKE_STUN_TICKS);
    expect(stunUntil(run(3, GemEarth.quake, 900))).toBeLessThanOrEqual(now(w.state));
    expect(stunUntil(run(3, GemEarth.skin, 580))).toBeLessThanOrEqual(now(w.state));
    expect(stunUntil(run(1, GemEarth.quake, 580))).toBeLessThanOrEqual(now(w.state));
  });
});

describe('element gems G3: air', () => {
  it('Pulling gust drags the foe toward the caster after a hit; a plain hit pushes it away', () => {
    const kb = (w: SimWorld): number => {
      firstHit(w);
      return w.state.arcade[1 * ARCADE_E + ArcadeE.kbVx] ?? 0;
    };
    const plain = kb(duel('wispera', 'pax', 4));
    expect(plain).toBeGreaterThan(0);
    const w = duel('wispera', 'pax', 4);
    power(w, 0, GemAir.gust);
    expect(GEM_GUST_PULL_PX).toBeGreaterThan(0);
    expect(kb(w)).toBeLessThan(0); // toward the caster (west of the foe)
  });

  it('Tailwind speeds the walk by the permille only on the stage element', () => {
    const walked = (stage: number, kind: number): number => {
      const w = duel('wispera', 'pax', stage);
      w.state.x[1] = 1500;
      power(w, 0, kind);
      const x0 = w.state.x[0] ?? 0;
      for (let t = 0; t < 40; t++) step(w, [Cmd.right, 0]);
      return (w.state.x[0] ?? 0) - x0;
    };
    const base = walked(4, GemAir.gust);
    expect(base).toBeGreaterThan(0);
    expect(walked(4, GemAir.tailwind)).toBeGreaterThan((base * 1100) / 1000);
    expect(walked(4, GemAir.tailwind)).toBeLessThanOrEqual((base * (GEM_TAILWIND_PM + 50)) / 1000);
    expect(walked(1, GemAir.tailwind)).toBeCloseTo(base);
  });

  it('Slipstream recovers cooldowns faster, only under the power', () => {
    const left = (stage: number, kind: number): number => {
      const w = duel('wispera', 'pax', stage);
      power(w, 0, kind);
      const c = cooldownIdx(0, 1);
      w.state.abil[c] = now(w.state) + 200;
      for (let t = 0; t < 100; t++) step(w, [0, 0]);
      return (w.state.abil[c] ?? 0) - now(w.state);
    };
    expect(left(4, GemAir.gust)).toBe(100);
    expect(left(4, GemAir.slipstream)).toBe(100 - 100 / GEM_SLIPSTREAM_EVERY);
    expect(left(1, GemAir.slipstream)).toBe(100);
  });
});

describe('element gems G3: determinism', () => {
  it('replays the same hash after a snapshot restore with a boulder active', () => {
    const w = duel('rokcore', 'pax', 3);
    power(w, 0, GemEarth.boulder);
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
