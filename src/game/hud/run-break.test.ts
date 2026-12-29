import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, characterId, Cmd, createMatch, createRenderView, createSnapshotBuf,
  DEFAULT_SIM_FLAGS, METER_MAX, restore, RoundPhase, ROUND_TIMER_TICKS, SIM_VERSION, SimEventKind, snapshot, step, type Command, type RenderArcade,
  type RenderView, type SimWorld,
} from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { runLineFor } from '../scenes/arena-logic';
import { arcadeBarOf, arcadeTailSlots } from './action-bar';
import { RUN_BREAK_NOTE, runBreakReady } from './run-break';
import { stunLine } from './stun-line';

/** P1 (ranged by default) against a melee foe that keeps attacking, straight into the fight. */
function fight(breakOn: boolean, p1: readonly string[] = ['fiara']): { world: SimWorld; view: RenderView } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 9, chapter: 1, difficulty: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, experimentalRunStunBreak: breakOn },
    p1: p1.map((id) => ({ character: characterId(id), xp: 1 })),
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
  const foeId = view.arcade()?.active(1) ?? 1;
  world.state.x[0] = 700; world.state.x[foeId] = 800;
  world.state.y[0] = 300; world.state.y[foeId] = 300;
  return { world, view };
}

const arcadeOf = (view: RenderView): RenderArcade => {
  const ar = view.arcade();
  if (!ar) throw new Error('not an Arcade view');
  return ar;
};

/** Tries the press on a copy of the match: does the sim start a run for `side` (after any hit-stop)? Leaves the match as it was. */
function simAccepts(world: SimWorld, view: RenderView, held: Command, side: 0 | 1 = 0): boolean {
  const hero = arcadeOf(view).active(side);
  const buf = createSnapshotBuf(world.state);
  snapshot(world.state, buf);
  let cmd: Command = held | Cmd.run;
  let started = false;
  for (let i = 0; i < 40 && !started; i++) {
    const frozen = arcadeOf(view).frozen;
    started = step(world, side === 0 ? [cmd, 0] : [0, cmd]).some((e) => e.kind === SimEventKind.runStarted && e.sourceId === hero);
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

/** What the player of `side` reads with this Arcade read-out. */
function shown(view: RenderView, ar: RenderArcade, side: 0 | 1 = 0): { note: string; disabled: boolean; highlight: boolean; stun: string | undefined; refusal: string | undefined } {
  const bar = view.actionBar(side);
  if (!bar?.run) throw new Error('no run');
  const read = arcadeBarOf(ar, side, false);
  const slot = arcadeTailSlots(read, bar).map(([s]) => s).find((s) => s.kind === 'run');
  return { note: slot?.note ?? '', disabled: slot?.disabled ?? false, highlight: slot?.highlight ?? false, stun: stunLine(read, false), refusal: runLineFor(view, ar, side) };
}

interface Seen { breaks: number; refused: number; superRefused: number; cooldownRefused: number }

/** Plays the match, comparing on every stunned tick what the HUD says with what the sim does with a press. */
function play(breakOn: boolean, check: (accepted: boolean, world: SimWorld, view: RenderView) => void, ticks = 3000): Seen {
  const { world, view } = fight(breakOn);
  const s = world.state;
  const seen: Seen = { breaks: 0, refused: 0, superRefused: 0, cooldownRefused: 0 };
  let pressed = false;
  let guarded: Command = 0; // the guard held on the last tick: what the read-out reflects
  for (let tick = 0; tick < ticks; tick++) {
    s.hp[0] = s.maxHp[0] ?? 0; // nobody falls: the match stays in one round
    s.hp[1] = s.maxHp[1] ?? 0;
    const held: Command = tick % 500 >= 400 ? Cmd.guard : 0;
    let cmd: Command = held;
    if (arcadeOf(view).stunned(0)) {
      const accepted = simAccepts(world, view, guarded);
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
    guarded = held;
    step(world, [cmd, foe(world, tick)]);
  }
  return seen;
}

describe('the "break free" cue against the sim', () => {
  it('says what the sim will do through the real view, on every stunned tick of a stepped match', () => {
    const seen = play(true, (accepted, _world, view) => {
      const ar = arcadeOf(view);
      const out = shown(view, ar);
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
    // The match reaches both answers, and the two refusals a HUD could not work out by itself.
    expect(seen.breaks).toBeGreaterThan(0);
    expect(seen.refused).toBeGreaterThan(0);
    expect(seen.superRefused).toBeGreaterThan(0);
    expect(seen.cooldownRefused).toBeGreaterThan(0);
  });

  it('with the stun break off neither the tile nor the line offers it, and the sim refuses every stunned press', () => {
    let stunnedTicks = 0;
    const matchTicks = 800;
    const seen = play(false, (_accepted, _world, view) => {
      stunnedTicks++;
      const out = shown(view, arcadeOf(view));
      expect(out.note).toBe(arcadeOf(view).running(0) ? 'Running' : "Can't run: stunned");
      expect(out.stun).toMatch(/actions locked$/);
    }, matchTicks);
    expect(stunnedTicks).toBeGreaterThan(0);
    expect(seen.breaks).toBe(0);
  });

  it('reads no hero as not breakable', () => {
    expect(runBreakReady({ runBreakReady: () => true } as unknown as RenderArcade, -1)).toBe(false);
  });
});

/** Stuns `side`'s active hero for `ticks` game ticks. */
function stunSide(world: SimWorld, view: RenderView, side: 0 | 1, ticks = 60): number {
  const id = arcadeOf(view).active(side);
  world.state.arcade[id * ARCADE_E + ArcadeE.stunUntil] = arcadeOf(view).gameTick + ticks;
  return id;
}

const LOCKED = { note: "Can't run: stunned", disabled: true, highlight: false, refusal: "Can't run while stunned" };
const FREE = { note: RUN_BREAK_NOTE, disabled: false, highlight: true, refusal: undefined };

describe('the cases where a stunned hero cannot break', () => {
  it('a hit during a run spends it: no offer in the hit-stop or after, then the cooldown is shown', () => {
    const { world, view } = fight(true, ['brazgor']);
    const foeId = arcadeOf(view).active(1);
    step(world, [Cmd.run, 0]);
    for (let i = 0; i < 40 && !arcadeOf(view).stunned(0); i++) step(world, [0, i % 2 === 0 ? Cmd.primary : 0]);
    expect([arcadeOf(view).stunned(0), arcadeOf(view).frozen, arcadeOf(view).running(0), foeId >= 0]).toEqual([true, true, true, true]);
    expect(shown(view, arcadeOf(view))).toMatchObject({ note: 'Running', stun: expect.stringMatching(/actions locked$/) as string });
    expect(simAccepts(world, view, 0)).toBe(false);
    for (let i = 0; i < 40 && arcadeOf(view).running(0); i++) step(world, [0, 0]);
    expect(arcadeOf(view).stunned(0)).toBe(true);
    expect(shown(view, arcadeOf(view))).toMatchObject({ ...LOCKED, stun: expect.stringMatching(/actions locked$/) as string });
    expect(simAccepts(world, view, 0)).toBe(false);
    for (let i = 0; i < 60 && arcadeOf(view).stunned(0); i++) step(world, [0, 0]);
    expect(shown(view, arcadeOf(view)).note).toMatch(/^Run Towards \d+s$/);
  });

  it('a cooldown ending inside the stun: the offer appears on the very tick the sim first takes the press', () => {
    const { world, view } = fight(true);
    stunSide(world, view, 0);
    world.state.arcade[ArcadeE.runReadyAt] = arcadeOf(view).gameTick + 4;
    const answers: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      const accepted = simAccepts(world, view, 0);
      expect(shown(view, arcadeOf(view))).toMatchObject(accepted ? FREE : LOCKED);
      answers.push(accepted);
      step(world, [0, 0]);
    }
    expect(answers).toEqual([false, false, false, false, true, true]);
  });

  it('stunned and rooted: no offer anywhere', () => {
    const { world, view } = fight(true);
    stunSide(world, view, 0);
    world.state.arcade[ArcadeE.rootUntil] = arcadeOf(view).gameTick + 100;
    expect(simAccepts(world, view, 0)).toBe(false);
    expect(shown(view, arcadeOf(view))).toMatchObject({ ...LOCKED, stun: expect.stringMatching(/actions locked$/) as string });
  });

  it('Guard held: no offer and no shield, a press is lost, and letting go on the press tick breaks', () => {
    const { world, view } = fight(true);
    stunSide(world, view, 0);
    step(world, [Cmd.guard, 0]);
    expect([arcadeOf(view).stunned(0), arcadeOf(view).guarding(0)]).toEqual([true, false]);
    expect(shown(view, arcadeOf(view))).toMatchObject({ ...LOCKED, stun: expect.stringMatching(/actions locked$/) as string });
    expect(simAccepts(world, view, Cmd.guard)).toBe(false);
    expect(simAccepts(world, view, 0)).toBe(true); // the tile has not seen the release yet
    step(world, [Cmd.guard | Cmd.run, 0]);
    step(world, [0, 0]);
    expect(arcadeOf(view).running(0)).toBe(false); // the press made under Guard does not carry over
    expect(shown(view, arcadeOf(view))).toMatchObject(FREE);
  });

  it('player 2 reads player 2, and player 1 is left alone', () => {
    const { world, view } = fight(true);
    stunSide(world, view, 1);
    expect(simAccepts(world, view, 0, 1)).toBe(true);
    expect(shown(view, arcadeOf(view), 1)).toMatchObject({ ...FREE, stun: expect.stringMatching(/Run breaks free$/) as string });
    expect(shown(view, arcadeOf(view))).toMatchObject({ disabled: false, highlight: false, stun: undefined });
  });

  it('after a tag the offer follows the hero who came in, not the one who spent its run', () => {
    const { world, view } = fight(true, ['fiara', 'brazgor']);
    step(world, [Cmd.run, 0]);
    for (let i = 0; i < 16; i++) step(world, [0, 0]);
    step(world, [Cmd.swap1, 0]);
    expect(arcadeOf(view).active(0)).not.toBe(0);
    for (let i = 0; i < 30; i++) step(world, [0, 0]);
    stunSide(world, view, 0);
    expect(simAccepts(world, view, 0)).toBe(true);
    expect(shown(view, arcadeOf(view))).toMatchObject(FREE);
  });
});
