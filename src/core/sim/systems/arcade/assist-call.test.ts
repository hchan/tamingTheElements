import { describe, expect, it } from 'vitest';
import { AssistEnd, HitStopCause } from '../../../data/arcade';
import { ASSIST_COOLDOWN_TICKS, ASSIST_ENTRY_TICKS } from '../../../data/arcade-assist';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { SnapshotRing } from '../../snapshot';
import {
  ARCADE_WORLD_BASE,
  ASSIST_T,
  ASSIST_TEAM_BASE,
  ArcadeE,
  ArcadeW,
  AssistPhase,
  AssistT,
  World,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { SwapBlock, swapAllowed } from '../swap';
import { skipIntro } from './round-testkit';

function setup(arcade: boolean, assist: boolean, bench = true): MatchSetup {
  return {
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: bench
      ? [
          { character: characterId('fiara'), xp: 1, assist: 1 },
          { character: characterId('pax'), xp: 1, assist: 2 },
        ]
      : [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
}

const fight = (bench = true): SimWorld => skipIntro(createMatch(setup(true, true, bench)));
const at = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;
const field = (w: SimWorld, f: number, team = 0): number => w.state.assist[at(team, f)] ?? 0;
const calls = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.assistCalled);
const pick = (e: SimEvent, keys: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(keys.map((k) => [k, (e as unknown as Record<string, unknown>)[k]]));

describe('assist call on command bit 17 (flag yAssist, dark)', () => {
  it('a bit-17 press in Arcade with yAssist calls the first bench hero: cooldown, entering phase, assistCalled', () => {
    const w = fight();
    const g = now(w.state);
    const evs = step(w, [Cmd.assist, 0]);
    expect(calls(evs).map((e) => pick(e, ['sourceId', 'team', 'assistant', 'variant']))).toEqual([{ sourceId: 1, team: 0, assistant: 1, variant: 2 }]);
    expect(field(w, AssistT.readyAt)).toBe(g + ASSIST_COOLDOWN_TICKS);
    expect(field(w, AssistT.assistant)).toBe(2);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
    expect(field(w, AssistT.phaseUntil)).toBe(g + ASSIST_ENTRY_TICKS);
    expect(field(w, AssistT.pressTick)).toBe(0);
  });

  it('a held bit calls once', () => {
    const w = fight();
    let n = 0;
    for (let i = 0; i < 40; i++) n += calls(step(w, [Cmd.assist, 0])).length;
    expect(n).toBe(1);
  });

  it('the phase ends with assistEnded (left) after the row stayTicks (alpha row of pax: 70), not after the entry', () => {
    const w = fight();
    step(w, [Cmd.assist, 0]);
    const ended: SimEvent[] = [];
    for (let i = 0; i < ASSIST_ENTRY_TICKS + 2; i++) ended.push(...step(w, [0, 0]).filter((e) => e.kind === SimEventKind.assistEnded));
    expect(ended).toEqual([]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    for (let i = 0; i < 70; i++) ended.push(...step(w, [0, 0]).filter((e) => e.kind === SimEventKind.assistEnded));
    expect(ended.map((e) => pick(e, ['team', 'assistant', 'reason']))).toEqual([{ team: 0, assistant: 1, reason: AssistEnd.left }]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.none);
    expect(field(w, AssistT.assistant)).toBe(0);
  });

  it.each<[string, (w: SimWorld) => void, boolean]>([
    ['cooldown', (w) => { w.state.assist[at(0, AssistT.readyAt)] = now(w.state) + 50; }, true],
    ['busy (stunned)', (w) => { w.state.arcade[ArcadeE.stunUntil] = now(w.state) + 50; }, true],
    ['assist phase running', (w) => {
      w.state.assist[at(0, AssistT.phase)] = AssistPhase.staying;
      w.state.assist[at(0, AssistT.assistant)] = 2;
      w.state.assist[at(0, AssistT.phaseUntil)] = now(w.state) + 50;
    }, true],
    ['no bench', () => undefined, false],
  ])('a refused press (%s) books nothing', (_n, arrange, bench) => {
    const w = fight(bench);
    arrange(w);
    const before = [field(w, AssistT.readyAt), field(w, AssistT.assistant), field(w, AssistT.phaseUntil)];
    expect(calls(step(w, [Cmd.assist, 0]))).toEqual([]);
    expect([field(w, AssistT.readyAt), field(w, AssistT.assistant), field(w, AssistT.phaseUntil)]).toEqual(before);
  });

  it('a press during the intro books nothing and has aged out by the fight', () => {
    const w = createMatch(setup(true, true));
    expect(calls(step(w, [Cmd.assist, 0]))).toEqual([]);
    expect(field(w, AssistT.readyAt)).toBe(0);
    for (let i = 0; i < 20; i++) expect(calls(step(w, [0, 0]))).toEqual([]);
    skipIntro(w);
    for (let i = 0; i < 20; i++) expect(calls(step(w, [0, 0]))).toEqual([]);
  });

  it('a same-tick tag wins and clears the press', () => {
    const w = fight();
    const evs = step(w, [Cmd.assist | Cmd.swap1, 0]);
    expect(evs.some((e) => e.kind === SimEventKind.swapped)).toBe(true);
    expect(calls(evs)).toEqual([]);
    expect(field(w, AssistT.pressTick)).toBe(0);
    for (let i = 0; i < 10; i++) expect(calls(step(w, [0, 0]))).toEqual([]);
  });

  it('swapAllowed reports assisting while the assist phase runs, and not after', () => {
    const w = fight();
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(0);
    step(w, [Cmd.assist, 0]);
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(SwapBlock.assisting);
    expect(swapAllowed(w, 1) & SwapBlock.assisting).toBe(0);
    for (let i = 0; i < ASSIST_ENTRY_TICKS + 2; i++) step(w, [0, 0]);
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(SwapBlock.assisting);
    for (let i = 0; i < 70; i++) step(w, [0, 0]);
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(0);
  });

  const freeze = (w: SimWorld, kind: number, ticks: number): void => {
    const s = w.state;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (s.world[World.tick] ?? 0) + ticks;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeKind] = kind;
  };

  it('a press during hit-stop is kept and calls once the clock runs', () => {
    const w = fight();
    freeze(w, HitStopCause.hit, 5);
    expect(calls(step(w, [Cmd.assist, 0]))).toEqual([]);
    let n = 0;
    for (let i = 0; i < 8; i++) n += calls(step(w, [Cmd.assist, 0])).length;
    expect(n).toBe(1);
  });

  it('a press during a super freeze is dropped', () => {
    const w = fight();
    freeze(w, HitStopCause.super, 5);
    expect(calls(step(w, [Cmd.assist, 0]))).toEqual([]);
    expect(field(w, AssistT.pressTick)).toBe(0);
    let n = 0;
    for (let i = 0; i < 20; i++) n += calls(step(w, [Cmd.assist, 0])).length;
    expect(n).toBe(0);
  });

  it('a pending press survives a snapshot restore', () => {
    const w = fight();
    const s = w.state;
    // A pending press that is refused (stunned) this tick but fires once the stun ends, within the buffer.
    s.arcade[ArcadeE.stunUntil] = now(s) + 3;
    const ring = new SnapshotRing(s, 4);
    ring.push(s, 0);
    const replay = (): { h: number; n: number } => {
      let n = calls(step(w, [Cmd.assist, 0])).length;
      expect(field(w, AssistT.pressTick)).not.toBe(0);
      for (let i = 0; i < 8; i++) n += calls(step(w, [Cmd.assist, 0])).length;
      return { h: hash(s), n };
    };
    const first = replay();
    expect(ring.restoreTick(s, 0)).toBe(true);
    expect(replay()).toEqual(first);
    expect(first.n).toBe(1);
  });

  it('with yAssist off, OR-ing bit 17 into every input leaves every tick hash identical (Arcade and Classic)', () => {
    for (const [arcade, assist] of [[true, false], [false, false], [false, true]] as const) {
      const plain = createMatch(setup(arcade, assist));
      const withBit = createMatch(setup(arcade, assist));
      let r = 12345;
      for (let i = 0; i < 600; i++) {
        r = (r * 1103515245 + 12345) & 0x7fffffff;
        const cmds: [Command, Command] = [r & 0x1ffff, (r >> 14) & 0x1ffff];
        step(plain, cmds);
        step(withBit, [cmds[0] | Cmd.assist, cmds[1] | Cmd.assist]);
        expect(hash(withBit.state), `arcade=${String(arcade)} yAssist=${String(assist)} tick ${String(i)}`).toBe(hash(plain.state));
      }
    }
  });

  it('with yAssist off, a two-round Arcade match across the round reset has identical hashes with bit 17 OR-ed in', () => {
    for (const arcade of [true, false]) {
      const plain = createMatch(setup(arcade, false));
      const withBit = createMatch(setup(arcade, false));
      for (let i = 0; i < 700; i++) {
        if (i === 100) {
          plain.state.hp[2] = 0;
          withBit.state.hp[2] = 0;
        }
        step(plain, [0, 0]);
        step(withBit, [Cmd.assist, Cmd.assist]);
        expect(hash(withBit.state), `arcade=${String(arcade)} tick ${String(i)}`).toBe(hash(plain.state));
      }
    }
  });
});
