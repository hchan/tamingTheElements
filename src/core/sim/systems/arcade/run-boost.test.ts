import { describe, expect, it } from 'vitest';
import { RUN_BREAK_HOLD_TICKS, RunEnd } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS, flagBit } from '../../../flags';
import { isFrozen, now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import { createRenderView } from '../../view';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { isStunned } from './stun';

/** `p1` (id 0) mid-arena against pax far to its right, straight into the fight, the boosted run on. */
function duel(p1: string, boost = true): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 24, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, experimentalRunBoost: boost }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = world.arena.x + world.arena.w / 2; s.y[0] = 300;
  s.x[1] = world.arena.x + world.arena.w - (s.w[1] ?? 0) - 10; s.y[1] = 300;
  return world;
}

const at = (w: SimWorld, f: number): number => w.state.arcade[0 * ARCADE_E + f] ?? 0;

/** Idles until the run ends; returns its `runEnded` and the game tick it ended on. */
function untilEnded(world: SimWorld, cmd: Command = 0): { ended: SimEvent; tick: number } {
  for (let i = 0; i < 400; i++) {
    const tick = now(world.state);
    const ended = step(world, [cmd, 0]).find((e) => e.kind === SimEventKind.runEnded);
    if (ended !== undefined) return { ended, tick };
  }
  throw new Error('the run never ended');
}

/** A scripted fight that taps Run while free, in hit-stop and stunned; returns a digest of every tick's state hash. */
function scriptedFight(): { digest: number; free: number; frozen: number; stunned: number; starts: number } {
  const world = skipIntro(createMatch({
    simVersion: 24, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, experimentalRunBoost: false, experimentalRunStunBreak: false }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  let seed = 12345;
  const roll = (n: number): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % n;
  };
  const out = { digest: 0, free: 0, frozen: 0, stunned: 0, starts: 0 };
  const prev: [Command, Command] = [0, 0];
  for (let i = 0; i < 6000; i++) {
    const cmds: [Command, Command] = [0, 0];
    for (const id of [0, 1] as const) {
      const toward = (s.x[1 - id] ?? 0) > (s.x[id] ?? 0) ? Cmd.right : Cmd.left;
      let c: Command = roll(10) < 7 ? toward : 0;
      if (roll(6) === 0) c |= Cmd.primary;
      if (roll(40) === 0) c |= Cmd.secondary;
      if (roll(6) === 0 && (prev[id] & Cmd.run) === 0) {
        c |= Cmd.run;
        if (isFrozen(s)) out.frozen++;
        else if (isStunned(s, id)) out.stunned++;
        else out.free++;
      }
      cmds[id] = c;
      prev[id] = c;
    }
    out.starts += step(world, cmds).filter((e) => e.kind === SimEventKind.runStarted).length;
    out.digest = (Math.imul(out.digest, 31) + hash(s)) >>> 0;
  }
  return out;
}

describe('boosted run and stun break, switched off', () => {
  it('keeps the parent commit hash on a fight with Run pressed free, in hit-stop and stunned', () => {
    const f = scriptedFight();
    expect(f.free).toBeGreaterThan(500);
    expect(f.frozen).toBeGreaterThan(50);
    expect(f.stunned).toBeGreaterThan(50);
    expect(f.starts).toBeGreaterThan(10);
    // Recorded on 1f804e2e00, before either rule existed. A later sim change that moves it re-records it with its reason.
    expect(f.digest).toBe(1261654060); // SIM_VERSION 186 (day-phase damage live), was 1869125733
  });
});

describe('boosted run (flag experimentalRunBoost)', () => {
  it('both flags are on by default and take world flag bits 1 and 2', () => {
    expect(DEFAULT_SIM_FLAGS.experimentalRunBoost).toBe(true);
    expect(DEFAULT_SIM_FLAGS.experimentalRunStunBreak).toBe(true);
    expect([flagBit('experimentalRunBoost'), flagBit('experimentalRunStunBreak')]).toEqual([1 << 1, 1 << 2]);
  });

  it('lasts 150 ticks and is ready 250 ticks after it expires', () => {
    const world = duel('fiara');
    world.state.speed[0] = 1;
    const start = now(world.state);
    step(world, [Cmd.run, 0]);
    expect(at(world, ArcadeE.runUntil)).toBe(start + 150);
    expect(createRenderView(world).actionBar(0)?.run).toMatchObject({ cooldownTicks: 250, activeTicks: 150 });
    const { ended, tick } = untilEnded(world);
    expect(ended).toMatchObject({ reason: RunEnd.expired });
    expect(tick - start).toBe(150);
    expect(at(world, ArcadeE.runReadyAt)).toBe(tick + 250);
  });

  it('is ready 250 ticks after a broken or interrupted run too', () => {
    const broken = duel('fiara');
    step(broken, [Cmd.run, 0]);
    for (let i = 0; i < RUN_BREAK_HOLD_TICKS; i++) step(broken, [0, 0]);
    const b = untilEnded(broken, Cmd.run);
    expect(b.ended).toMatchObject({ reason: RunEnd.broken });
    expect(at(broken, ArcadeE.runReadyAt)).toBe(b.tick + 250);

    const hit = duel('fiara');
    step(hit, [Cmd.run, 0]);
    hit.state.arcade[ArcadeE.stunUntil] = now(hit.state) + 20;
    const i = untilEnded(hit);
    expect(i.ended).toMatchObject({ reason: RunEnd.interrupted });
    expect(at(hit, ArcadeE.runReadyAt)).toBe(i.tick + 250);
  });

  it.each([['fiara', 'away'], ['pax', 'towards']])('%s runs %s at 1.2x her walking speed', (hero) => {
    const moved = (cmd: Command): number => {
      const world = duel(hero);
      world.state.speed[0] = 5;
      step(world, [cmd, 0]);
      for (let i = 0; i < 9; i++) step(world, [cmd === Cmd.run ? 0 : cmd, 0]);
      const x = world.state.x[0] ?? 0;
      step(world, [cmd === Cmd.run ? 0 : cmd, 0]);
      return Math.abs((world.state.x[0] ?? 0) - x);
    };
    expect(moved(Cmd.right)).toBeGreaterThan(0);
    expect(moved(Cmd.run) / moved(Cmd.right)).toBeCloseTo(1.2, 5);
  });

  it('leaves the action bar without activeTicks when off', () => {
    expect(createRenderView(duel('fiara', false)).actionBar(0)?.run).not.toHaveProperty('activeTicks');
  });
});
