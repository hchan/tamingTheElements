import {
  ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, characterId, Cmd, createMatch, createRenderView, createSnapshotBuf,
  DEFAULT_SIM_FLAGS, METER_MAX, restore, RoundPhase, ROUND_TIMER_TICKS, SIM_VERSION, SimEventKind, snapshot, step, type Command, type RenderArcade,
  type RenderView, type SimWorld,
} from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { runLineFor } from '../scenes/arena-logic';
import { arcadeBarOf, arcadeTailSlots } from './action-bar';
import { RUN_BREAK_NOTE, runBreakReady, type RunBreakRead } from './run-break';
import { stunLine } from './stun-line';

/** P1 (ranged) against a melee foe that keeps attacking, straight into the fight. */
function fight(breakOn: boolean): { world: SimWorld; view: RenderView } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 9, chapter: 1, difficulty: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, experimentalRunStunBreak: breakOn },
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('brazgor'), xp: 1 }],
  });
  const w = world.state.arcade;
  w[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  w[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  w[ARCADE_WORLD_BASE + ArcadeW.phaseUntil] = 0;
  w[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = ROUND_TIMER_TICKS;
  w[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  w[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  const view = createRenderView(world);
  for (let i = 0; i < 5; i++) step(world, [0, 0]);
  world.state.x[0] = 700; world.state.x[1] = 800;
  world.state.y[0] = 300; world.state.y[1] = 300;
  return { world, view };
}

const arcadeOf = (view: RenderView): RenderArcade => {
  const ar = view.arcade();
  if (!ar) throw new Error('not an Arcade view');
  return ar;
};

/** Tries the press on a copy of the match: does the sim start a run for P1 (after any hit-stop)? Leaves the match as it was. */
function simAccepts(world: SimWorld, view: RenderView, held: Command): boolean {
  const buf = createSnapshotBuf(world.state);
  snapshot(world.state, buf);
  let cmd: Command = held | Cmd.run;
  let started = false;
  for (let i = 0; i < 40 && !started; i++) {
    const frozen = arcadeOf(view).frozen;
    started = step(world, [cmd, 0]).some((e) => e.kind === SimEventKind.runStarted && e.sourceId === 0);
    cmd = held;
    if (!frozen) break;
  }
  restore(world.state, buf);
  return started;
}

/** The foe walks up and attacks; every so often it gets a full meter and uses its Super. */
function foe(world: SimWorld, tick: number): Command {
  const s = world.state;
  if (tick % 700 === 350) s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter] = METER_MAX;
  const gap = (s.x[1] ?? 0) - (s.x[0] ?? 0);
  const walk = gap > 110 ? Cmd.left : gap < -110 ? Cmd.right : 0;
  const hit = tick % 6 === 0 ? Cmd.primary : 0;
  return walk | hit | (tick % 700 >= 350 && tick % 700 < 420 && tick % 2 === 0 ? Cmd.super : 0);
}

/** What the player reads for P1 with this Arcade read-out. */
function shown(view: RenderView, ar: RenderArcade): { note: string; disabled: boolean; highlight: boolean; stun: string | undefined; refusal: string | undefined } {
  const bar = view.actionBar(0);
  if (!bar?.run) throw new Error('no run');
  const read = arcadeBarOf(ar, 0, false);
  const slot = arcadeTailSlots(read, bar).map(([s]) => s).find((s) => s.kind === 'run');
  return { note: slot?.note ?? '', disabled: slot?.disabled ?? false, highlight: slot?.highlight ?? false, stun: stunLine(read, false), refusal: runLineFor(view, ar) };
}

interface Seen { breaks: number; refused: number; superRefused: number; cooldownRefused: number }

/** Plays the match, comparing on every stunned tick what the HUD says with what the sim does with a press. */
function play(breakOn: boolean, check: (accepted: boolean, world: SimWorld, view: RenderView) => void, ticks = 3000): Seen {
  const { world, view } = fight(breakOn);
  const s = world.state;
  const seen: Seen = { breaks: 0, refused: 0, superRefused: 0, cooldownRefused: 0 };
  let pressed = false;
  for (let tick = 0; tick < ticks; tick++) {
    s.hp[0] = s.maxHp[0] ?? 0; // nobody falls: the match stays in one round
    s.hp[1] = s.maxHp[1] ?? 0;
    const held: Command = tick % 500 >= 400 ? Cmd.guard : 0;
    let cmd: Command = held;
    if (arcadeOf(view).stunned(0)) {
      const accepted = simAccepts(world, view, held);
      check(accepted, world, view);
      if (accepted) {
        seen.breaks++;
        // Take some of the breaks, so that later stuns meet the run's cooldown.
        if (!pressed && seen.breaks % 3 === 1) cmd |= Cmd.run;
      } else {
        seen.refused++;
        if ((s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.superState] ?? 0) !== 0) seen.superRefused++;
        if ((s.arcade[ArcadeE.runReadyAt] ?? 0) > arcadeOf(view).gameTick) seen.cooldownRefused++;
      }
    }
    pressed = (cmd & Cmd.run) !== 0;
    step(world, [cmd, foe(world, tick)]);
  }
  return seen;
}

describe('the "break free" cue against the sim', () => {
  it('says what the sim will do, on every stunned tick of a stepped match', () => {
    const seen = play(true, (accepted, _world, view) => {
      // The view field this needs (see run-break.ts), answered by the sim itself.
      const ar = arcadeOf(view);
      const read: RenderArcade & RunBreakRead = { ...ar, stunned: (id) => ar.stunned(id), runBreakReady: (id) => id === 0 && accepted };
      const out = shown(view, read);
      if (ar.running(0)) {
        // Hit during a run, before the hit-stop ends: a press is the run's own stop, never a break.
        expect(accepted).toBe(false);
        expect(out.note).toBe('Running');
      } else if (accepted) {
        expect(out).toMatchObject({ note: RUN_BREAK_NOTE, disabled: false, highlight: true, refusal: undefined });
        expect(out.stun).toMatch(/Run breaks free$/);
      } else {
        expect(out).toMatchObject({ note: "Can't run: stunned", disabled: true, highlight: false });
        expect(out.stun).toMatch(/actions locked$/);
      }
    });
    // The match reaches both answers, and the two refusals the view cannot see coming.
    expect(seen.breaks).toBeGreaterThan(0);
    expect(seen.refused).toBeGreaterThan(0);
    expect(seen.superRefused).toBeGreaterThan(0);
    expect(seen.cooldownRefused).toBeGreaterThan(0);
  });

  it('never promises a break with the real view, which has no read-out for it yet', () => {
    const seen = play(true, (_accepted, _world, view) => {
      const out = shown(view, arcadeOf(view));
      expect(out.note).toBe(arcadeOf(view).running(0) ? 'Running' : "Can't run: stunned");
      expect(out.stun ?? '').not.toContain('breaks free');
    });
    expect(seen.breaks).toBeGreaterThan(0);
  });

  it('reads no hero as not breakable', () => {
    expect(runBreakReady({ runBreakReady: () => true } as unknown as RenderArcade, -1)).toBe(false);
    expect(runBreakReady({} as RenderArcade, 0)).toBe(false);
  });

  it('with the stun break off the sim refuses every stunned press', () => {
    expect(play(false, () => undefined, 800).breaks).toBe(0);
  });
});
