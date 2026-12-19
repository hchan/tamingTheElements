import { describe, expect, it } from 'vitest';
import { AssistEnd } from '../../../data/arcade';
import { ASSIST_DAMAGE_TAKEN_PM, ASSIST_ENTRY_TICKS } from '../../../data/arcade-assist';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { GEM_BUFF_TICKS, GEM_SHARD_COUNT, GEM_SHARD_GRACE_TICKS, GemWater } from '../../../data/gems';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, ASSIST_T, ASSIST_TEAM_BASE, AssistPhase,
  AssistT, EntityFlag, EntityKind, GEM_T, GEM_TEAM_BASE, GemT, MAX_ENTITIES,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { ABILITY_DEFS, spawnBulletId } from '../projectile';
import { SUPER_BULLET } from '../ability-info';
import { enemyAssistant, hitAssistant, isGemShard, markGemShard, shotHitsAssistant } from './assist-hit';
import { arcadeHitAmount } from './hit';
import { skipIntro } from './round-testkit';

const CALLER = 0;
const ASSISTANT = 1;
const FOE = 2;

/** Team 0: fiara (caller, id 0) and quarrak (assistant, id 1); team 1: `foe` (id 2). In the fight phase. */
function fight(foe: string, assist = true, gems = false): SimWorld {
  const setup: MatchSetup = {
    simVersion: 166,
    seed: 7,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }, { character: characterId('quarrak'), xp: 1 }],
    p2: [{ character: characterId(foe), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup, gems));
  const s = w.state;
  [s.x[CALLER], s.y[CALLER], s.dir[CALLER], s.x[FOE], s.y[FOE]] = [600, 300, 0, 1150, 300];
  return w;
}

const IDLE: readonly [Command, Command] = [0, 0];
const field = (w: SimWorld, f: number, team = 0): number => w.state.assist[ASSIST_TEAM_BASE + team * ASSIST_T + f] ?? 0;
const meter = (w: SimWorld, team: number): number => w.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter] ?? 0;
const of = (evs: readonly SimEvent[], kind: number): readonly SimEvent[] => evs.filter((e) => e.kind === kind);
const targets = (evs: readonly SimEvent[], kind: number, id: number): readonly SimEvent[] =>
  evs.filter((e) => e.kind === kind && e.target === id);

function run(w: SimWorld, n: number, cmds: readonly [Command, Command] = IDLE): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...step(w, cmds));
  return out;
}

/**
 * Calls team 0's assist, then lines up: the foe just west of the assistant and the caller far east (the foe faces and
 * aims east, so its swing or shot meets the assistant first). `callerOnAssistant` puts the caller on the assistant instead.
 */
function callAndLineUp(w: SimWorld, callerOnAssistant = false): void {
  const s = w.state;
  step(w, [Cmd.assist, 0]);
  expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
  const ax = s.x[ASSISTANT] ?? 0;
  const fx = ax - (s.w[FOE] ?? 0) - 2;
  const fy = s.y[ASSISTANT] ?? 0;
  [s.x[FOE], s.y[FOE], s.px[FOE], s.py[FOE]] = [fx, fy, fx, fy];
  s.dir[FOE] = 0;
  s.arcade[FOE * ARCADE_E + ArcadeE.aim] = 1; // aim east (dir8 0, stored plus one)
  const cx = callerOnAssistant ? ax : 1150;
  [s.x[CALLER], s.px[CALLER]] = [cx, cx];
}

/** The foe presses its primary once, then idles for `n - 1` steps; returns every event. */
function attack(w: SimWorld, n: number): SimEvent[] {
  return [...step(w, [0, Cmd.primary]), ...run(w, n - 1)];
}

const defIdx = (id: string): number => ALL_ABILITIES.findIndex((d) => d.id === id);

describe('hitAssistant', () => {
  it('removes the plain Arcade hit amount x ASSIST_DAMAGE_TAKEN_PM, emits damage and ends the assist (hit)', () => {
    const w = fight('lavax');
    const s = w.state;
    step(w, [Cmd.assist, 0]);
    s.hp[ASSISTANT] = 500;
    const def = defIdx('crimson-fire');
    const want = (arcadeHitAmount(s, FOE, ASSISTANT, 13, def, false, 1000, 1000) * ASSIST_DAMAGE_TAKEN_PM) / 1000;
    expect(want).toBeCloseTo(18.1896, 4);
    const sink = new EventSink(0);
    expect(hitAssistant(s, sink, FOE, FOE, ASSISTANT, 13, def)).toBe(want);
    expect(s.hp[ASSISTANT]).toBe(500 - want);
    expect(of(sink.events, SimEventKind.damage)).toMatchObject([{ target: ASSISTANT, attacker: FOE, amount: want }]);
    expect(of(sink.events, SimEventKind.assistEnded)).toMatchObject([{ team: 0, assistant: ASSISTANT, reason: AssistEnd.hit }]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.none);
  });

  it('keeps 1 HP (the floor): a big hit leaves 1, a hit on 1 HP removes nothing but still ends the assist', () => {
    const w = fight('lavax');
    const s = w.state;
    step(w, [Cmd.assist, 0]);
    s.hp[ASSISTANT] = 5;
    const def = defIdx('crimson-fire');
    expect(hitAssistant(s, new EventSink(0), FOE, FOE, ASSISTANT, 400, def)).toBe(4);
    expect(s.hp[ASSISTANT]).toBe(1);
    step(w, IDLE);
    const w2 = fight('lavax');
    step(w2, [Cmd.assist, 0]);
    w2.state.hp[ASSISTANT] = 1;
    const sink = new EventSink(0);
    expect(hitAssistant(w2.state, sink, FOE, FOE, ASSISTANT, 400, def)).toBe(0);
    expect(w2.state.hp[ASSISTANT]).toBe(1);
    expect(of(sink.events, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
  });
});

describe('enemyAssistant', () => {
  it('is the running assistant only while alive, benched, not dead, not translucent and not invulnerable', () => {
    const w = fight('lavax');
    const s = w.state;
    expect(enemyAssistant(s, 1)).toBe(-1); // no phase
    step(w, [Cmd.assist, 0]);
    expect(enemyAssistant(s, 1)).toBe(ASSISTANT);
    expect(enemyAssistant(s, 0)).toBe(-1); // own team's assistant is never an enemy
    const f = s.flags[ASSISTANT] ?? 0;
    s.flags[ASSISTANT] = f & ~EntityFlag.benched; // a KO swap brought it in: it is the active hero now
    expect(enemyAssistant(s, 1)).toBe(-1);
    s.flags[ASSISTANT] = f | EntityFlag.dead;
    expect(enemyAssistant(s, 1)).toBe(-1);
    s.flags[ASSISTANT] = f | EntityFlag.translucent;
    expect(enemyAssistant(s, 1)).toBe(-1);
    s.flags[ASSISTANT] = f;
    s.arcade[ASSISTANT * ARCADE_E + ArcadeE.invulnUntil] = now(s) + 10;
    expect(enemyAssistant(s, 1)).toBe(-1);
  });
});

describe('assist is hittable in a match', () => {
  it('a projectile hits the assistant while entering: 1.5x, no hitConfirmed/hitStop/stun/knockback/combo, no assistCast', () => {
    const w = fight('lavax');
    const s = w.state;
    callAndLineUp(w);
    const hp0 = s.hp[ASSISTANT] ?? 0;
    const m0 = meter(w, 0);
    const m1 = meter(w, 1);
    const evs = attack(w, 6);
    const dmg = targets(evs, SimEventKind.damage, ASSISTANT);
    expect(dmg).toHaveLength(1);
    const amount = dmg[0]?.amount ?? 0;
    expect(amount).toBeCloseTo(18.1896, 4);
    expect(s.hp[ASSISTANT]).toBe(hp0 - amount);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ team: 0, assistant: ASSISTANT, reason: AssistEnd.hit }]);
    expect(targets(evs, SimEventKind.hitConfirmed, ASSISTANT)).toEqual([]);
    expect(of(evs, SimEventKind.hitStop)).toEqual([]);
    expect(s.arcade[ASSISTANT * ARCADE_E + ArcadeE.stunUntil]).toBe(0);
    expect([s.arcade[ASSISTANT * ARCADE_E + ArcadeE.kbVx], s.arcade[ASSISTANT * ARCADE_E + ArcadeE.kbVy]]).toEqual([0, 0]);
    expect(s.arcade[ARCADE_TEAM_BASE + 1 * ARCADE_T + ArcadeT.comboHits]).toBe(0);
    expect(meter(w, 1)).toBeGreaterThan(m1);
    expect(meter(w, 0)).toBe(m0);
    // Entering ended by the hit: the entry cast never comes.
    expect(of(run(w, ASSIST_ENTRY_TICKS + 2), SimEventKind.assistCast)).toEqual([]);
    expect(of(evs, SimEventKind.assistCast)).toEqual([]);
  });

  it('a melee swing hits the assistant once (1 HP floor holds) and ends the assist (hit)', () => {
    const w = fight('nykra');
    const s = w.state;
    callAndLineUp(w);
    s.hp[ASSISTANT] = 3;
    const evs = attack(w, 6);
    expect(targets(evs, SimEventKind.damage, ASSISTANT)).toMatchObject([{ amount: 2, attacker: FOE }]);
    expect(s.hp[ASSISTANT]).toBe(1);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
    expect(targets(evs, SimEventKind.hitConfirmed, ASSISTANT)).toEqual([]);
    expect(s.arcade[ASSISTANT * ARCADE_E + ArcadeE.stunUntil]).toBe(0);
  });

  it('a Hurricane hits the assistant once and halves as usual', () => {
    const w = fight('echo');
    const s = w.state;
    callAndLineUp(w);
    const evs = [...step(w, [0, Cmd.secondary]), ...run(w, 8)];
    expect(targets(evs, SimEventKind.damage, ASSISTANT)).toHaveLength(1);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
    expect(s.arcade[ASSISTANT * ARCADE_E + ArcadeE.stunUntil]).toBe(0);
  });

  it('a Snag on the assistant is damage only: no root, the assist ends', () => {
    const w = fight('treenoc');
    const s = w.state;
    callAndLineUp(w);
    const evs = attack(w, 6);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
    expect(of(evs, SimEventKind.snag)).toEqual([]);
    expect(s.arcade[ASSISTANT * ARCADE_E + ArcadeE.rootUntil]).toBe(0);
  });

  it('the active hero is hit first when the shot overlaps both; the assist goes on', () => {
    const w = fight('lavax');
    callAndLineUp(w, true);
    const evs = attack(w, 6);
    expect(targets(evs, SimEventKind.hitConfirmed, CALLER)).toHaveLength(1);
    expect(targets(evs, SimEventKind.damage, ASSISTANT)).toEqual([]);
    expect(of(evs, SimEventKind.assistEnded)).toEqual([]);
  });

  it('a translucent assistant is not hit and the assist does not end', () => {
    const w = fight('lavax');
    const s = w.state;
    callAndLineUp(w);
    s.flags[ASSISTANT] = (s.flags[ASSISTANT] ?? 0) | EntityFlag.translucent;
    const evs = attack(w, 6);
    expect(targets(evs, SimEventKind.damage, ASSISTANT)).toEqual([]);
    expect(of(evs, SimEventKind.assistEnded).filter((e) => e.reason === AssistEnd.hit)).toEqual([]);
  });

  it('a KO-swapped assistant is hit once per shot, as the active hero, and the assist ends koSwap', () => {
    const w = fight('lavax');
    const s = w.state;
    callAndLineUp(w);
    s.hp[CALLER] = 0;
    const ko = step(w, IDLE); // death swaps the assistant in
    expect((s.flags[ASSISTANT] ?? 0) & EntityFlag.benched).toBe(0);
    // The tag-in put it where the caller stood, invulnerable: bring it back next to the foe and let it be hit.
    const nx = (s.x[FOE] ?? 0) + (s.w[FOE] ?? 0) + 2;
    [s.x[ASSISTANT], s.px[ASSISTANT]] = [nx, nx];
    s.arcade[ASSISTANT * ARCADE_E + ArcadeE.invulnUntil] = 0;
    const evs = [...ko, ...attack(w, 6)];
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.koSwap }]);
    const hits = targets(evs, SimEventKind.damage, ASSISTANT);
    expect(hits).toHaveLength(1);
    expect(targets(evs, SimEventKind.hitConfirmed, ASSISTANT)).toHaveLength(1);
  });

  it('flag off: a shot through a benched hero hits nothing (no assist block)', () => {
    const w = fight('lavax', false);
    const s = w.state;
    expect(s.assist.length).toBe(0);
    s.x[ASSISTANT] = 504;
    s.y[ASSISTANT] = 300;
    s.x[FOE] = 504 - (s.w[FOE] ?? 0) - 2;
    s.y[FOE] = 300;
    s.arcade[FOE * ARCADE_E + ArcadeE.aim] = 1;
    s.x[CALLER] = 1150;
    const evs = attack(w, 6);
    expect(targets(evs, SimEventKind.damage, ASSISTANT)).toEqual([]);
  });
});

/** A shot of the foe on the assistant (box = the assistant's), as SUPER_BULLET; `shard` marks it as a gem water shard. */
function superShot(w: SimWorld, def: number, damage: number, shard: boolean): number {
  const s = w.state;
  const d = ABILITY_DEFS[def];
  if (d === undefined) throw new Error('no def');
  const id = spawnBulletId(w, FOE, def, d, 0);
  s.hitMask[id] = SUPER_BULLET;
  if (shard) {
    markGemShard(s, id);
    s.expireTick[id] = now(s); // the split grace is over
  }
  s.hp[id] = damage;
  return id;
}
const boxOf = (w: SimWorld, id: number): { x: number; y: number; w: number; h: number } =>
  ({ x: w.state.x[id] ?? 0, y: w.state.y[id] ?? 0, w: w.state.w[id] ?? 0, h: w.state.h[id] ?? 0 });

describe('gem water shards and super icicles (both SUPER_BULLET)', () => {
  it('a gem water shard hits the assistant like an ordinary shot: 1.5x, then the 1 HP floor', () => {
    const w = fight('ishimi');
    const s = w.state;
    step(w, [Cmd.assist, 0]);
    s.hp[ASSISTANT] = 500;
    const def = defIdx('icicles');
    const id = superShot(w, def, 8, true);
    expect(isGemShard(s, id)).toBe(true);
    const want = (arcadeHitAmount(s, FOE, ASSISTANT, 8, def, false, 1000, 1000) * ASSIST_DAMAGE_TAKEN_PM) / 1000;
    expect(want).toBeCloseTo(17.182176, 4);
    const sink = new EventSink(0);
    expect(shotHitsAssistant(s, sink, id, boxOf(w, ASSISTANT))).toBe(true);
    expect(s.hp[ASSISTANT]).toBe(500 - want);
    expect(of(sink.events, SimEventKind.damage)).toMatchObject([{ target: ASSISTANT, attacker: FOE, amount: want }]);
    expect(of(sink.events, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
    // The floor: a shard on a 2 HP assistant removes 1.
    const w2 = fight('ishimi');
    step(w2, [Cmd.assist, 0]);
    w2.state.hp[ASSISTANT] = 2;
    const big = superShot(w2, def, 400, true);
    const sink2 = new EventSink(0);
    expect(shotHitsAssistant(w2.state, sink2, big, boxOf(w2, ASSISTANT))).toBe(true);
    expect(w2.state.hp[ASSISTANT]).toBe(1);
    expect(of(sink2.events, SimEventKind.damage)).toMatchObject([{ target: ASSISTANT, amount: 1 }]);
  });

  it('a super icicle (unmarked SUPER_BULLET) never hits the assistant and the assist goes on', () => {
    const w = fight('ishimi');
    const s = w.state;
    step(w, [Cmd.assist, 0]);
    const hp0 = s.hp[ASSISTANT] ?? 0;
    const id = superShot(w, defIdx('icicles'), 8, false);
    expect(isGemShard(s, id)).toBe(false);
    const sink = new EventSink(0);
    expect(shotHitsAssistant(s, sink, id, boxOf(w, ASSISTANT))).toBe(false);
    expect(s.hp[ASSISTANT]).toBe(hp0);
    expect(sink.events).toEqual([]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
  });

  it('a shard still in its split grace does not hit the assistant', () => {
    const w = fight('ishimi');
    const s = w.state;
    step(w, [Cmd.assist, 0]);
    const id = superShot(w, defIdx('icicles'), 8, true);
    s.expireTick[id] = now(s) + GEM_SHARD_GRACE_TICKS;
    expect(shotHitsAssistant(s, new EventSink(0), id, boxOf(w, ASSISTANT))).toBe(false);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
  });

  it('a split marks its shards only with the assist block; a marked shard hits the assistant in a match', () => {
    const shardsOf = (w: SimWorld): number[] => {
      const out: number[] = [];
      for (let i = 0; i < MAX_ENTITIES; i++) {
        if (w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0
          && w.state.hitMask[i] === SUPER_BULLET) out.push(i);
      }
      return out;
    };
    /** The foe (water, shards power, water stage) shoots the caller next to it; returns once the shot has split. */
    const split = (assist: boolean): SimWorld => {
      const w = fight('ishimi', assist, true);
      const s = w.state;
      s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
      s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
      s.gems[GEM_TEAM_BASE + 1 * GEM_T + GemT.active] = GemWater.shards + 1;
      s.gems[GEM_TEAM_BASE + 1 * GEM_T + GemT.until] = now(s) + GEM_BUFF_TICKS;
      if (assist) step(w, [Cmd.assist, 0]);
      [s.x[FOE], s.y[FOE], s.px[FOE], s.py[FOE], s.dir[FOE]] = [500, 300, 500, 300, 0];
      [s.x[CALLER], s.y[CALLER], s.px[CALLER], s.py[CALLER]] = [580, 300, 580, 300];
      s.hp[CALLER] = 10_000;
      s.arcade[FOE * ARCADE_E + ArcadeE.aim] = 1;
      step(w, [0, Cmd.secondary]);
      for (let t = 0; t < 60 && shardsOf(w).length === 0; t++) step(w, IDLE);
      expect(shardsOf(w)).toHaveLength(GEM_SHARD_COUNT);
      return w;
    };
    const dark = split(false);
    expect(dark.state.assist.length).toBe(0);
    expect(shardsOf(dark).some((id) => isGemShard(dark.state, id))).toBe(false);
    const w = split(true);
    const s = w.state;
    expect(shardsOf(w).every((id) => isGemShard(s, id))).toBe(true);
    // Park one shard, past its grace, on the assistant (the caller out of the way): once the hit-stop of the split's hit
    // is over, the shard hits the assistant.
    const sh = shardsOf(w)[0] ?? -1;
    [s.x[CALLER], s.px[CALLER]] = [1150, 1150];
    const hp0 = s.hp[ASSISTANT] ?? 0;
    const evs: SimEvent[] = [];
    for (let t = 0; t < 30 && ((s.flags[sh] ?? 0) & EntityFlag.alive) !== 0; t++) {
      const cx = (s.x[ASSISTANT] ?? 0) + ((s.w[ASSISTANT] ?? 0) - (s.w[sh] ?? 0)) / 2;
      const cy = (s.y[ASSISTANT] ?? 0) + ((s.h[ASSISTANT] ?? 0) - (s.h[sh] ?? 0)) / 2;
      [s.x[sh], s.px[sh], s.y[sh], s.py[sh], s.vx[sh], s.vy[sh], s.expireTick[sh]] = [cx, cx, cy, cy, 0, 0, now(s)];
      evs.push(...step(w, IDLE));
    }
    const dmg = targets(evs, SimEventKind.damage, ASSISTANT);
    expect(dmg).toHaveLength(1);
    expect(s.hp[ASSISTANT]).toBe(hp0 - (dmg[0]?.amount ?? 0));
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ reason: AssistEnd.hit }]);
  });
});
