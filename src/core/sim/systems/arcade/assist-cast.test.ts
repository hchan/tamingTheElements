import { describe, expect, it } from 'vitest';
import { AssistEnd } from '../../../data/arcade';
import { ASSIST_ENTRY_TICKS, ASSIST_OFFSET_PX, ASSIST_VARIANTS, assistRowFor } from '../../../data/arcade-assist';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { CHARACTERS } from '../../../data/characters';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { SnapshotRing } from '../../snapshot';
import { ARCADE_TEAM_BASE, ArcadeT, ASSIST_E, AssistE, AssistPhase, AssistT, ASSIST_T, ASSIST_TEAM_BASE, cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { SwapBlock, swapAllowed } from '../swap';
import { REST_HEAL_EVERY } from '../../../data/arcade';
import { skipIntro } from './round-testkit';

interface Opts {
  readonly caller?: string;
  readonly assistant: string;
  readonly variant?: 0 | 1 | 2;
  readonly third?: string;
}

/** Team 0: caller (id 0), assistant (id 1), optional third (id 2); team 1: one foe far to the east. In the fight phase. */
function fight(o: Opts): SimWorld {
  const setup: MatchSetup = {
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true },
    chapter: 1,
    difficulty: 1,
    p1: [
      { character: characterId(o.caller ?? 'fiara'), xp: 1 },
      { character: characterId(o.assistant), xp: 1, assist: o.variant ?? 0 },
      ...(o.third === undefined ? [] : [{ character: characterId(o.third), xp: 1 }]),
    ],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  const foe = o.third === undefined ? 2 : 3;
  [s.x[0], s.y[0], s.dir[0], s.x[foe], s.y[foe]] = [600, 300, 0, 1150, 300];
  return w;
}

const at = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;
const field = (w: SimWorld, f: number, team = 0): number => w.state.assist[at(team, f)] ?? 0;
const of = (evs: readonly SimEvent[], kind: number): readonly SimEvent[] => evs.filter((e) => e.kind === kind);
const IDLE: readonly [Command, Command] = [0, 0];

function run(w: SimWorld, n: number, cmds: readonly [Command, Command] = IDLE): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...step(w, cmds));
  return out;
}

/** Calls the assist; returns the call tick (the game tick the call step ran at). */
function call(w: SimWorld): number {
  const g = now(w.state);
  step(w, [Cmd.assist, 0]);
  return g;
}

/** Steps to the entry-cast step (the step running at call + ASSIST_ENTRY_TICKS) with `cmds` on it; returns its events. */
function toCast(w: SimWorld, g: number, cmds: readonly [Command, Command] = IDLE): readonly SimEvent[] {
  run(w, g + ASSIST_ENTRY_TICKS - now(w.state));
  return step(w, cmds);
}

const kindOf = (hero: string, slot: number): string | undefined =>
  ALL_ABILITIES.find((d) => d.id === CHARACTERS.find((c) => c.id === hero)?.abilities[slot])?.kind;

/** The first (hero, variant) whose row casts an ability of one of `kinds` (heroes with a special slot excluded). */
function pickByKind(kinds: readonly string[]): { hero: string; variant: 0 | 1 | 2 } {
  for (const [hero, rows] of ASSIST_VARIANTS) {
    if (hero === 'treenoc' || hero === 'fiara' || hero === 'pax') continue;
    for (let v = 0; v < rows.length; v++) {
      const k = kindOf(hero, rows[v]?.ability ?? 0);
      if (k !== undefined && kinds.includes(k)) return { hero, variant: v as 0 | 1 | 2 };
    }
  }
  throw new Error('no hero for kinds');
}

describe('assist placement', () => {
  it('puts the assistant ASSIST_OFFSET_PX behind the caller (opposite its facing), benched, with the caller facing', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    s.dir[0] = 0;
    call(w);
    expect([s.x[1], s.y[1], s.px[1], s.py[1]]).toEqual([600 - ASSIST_OFFSET_PX, 300, 600 - ASSIST_OFFSET_PX, 300]);
    expect(s.dir[1]).toBe(0);
    expect((s.flags[1] ?? 0) & EntityFlag.benched).toBe(EntityFlag.benched);
  });

  it('clamps to the arena', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    s.x[0] = w.arena.x + 10;
    call(w);
    expect(s.x[1]).toBe(w.arena.x);
  });
});

describe('assist entry cast and leave', () => {
  it('casts once at call + 12 (assistCast, an assistant-owned entity, cooldown unchanged), then stays', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    const g = call(w);
    const cd = cooldownIdx(1, 1);
    const ready = s.abil[cd];
    const before = run(w, ASSIST_ENTRY_TICKS - 1);
    expect(of(before, SimEventKind.assistCast)).toEqual([]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
    const evs = step(w, IDLE);
    expect(of(evs, SimEventKind.assistCast).map((e) => ({ a: (e as unknown as { assistant: number }).assistant, v: (e as unknown as { variant: number }).variant }))).toEqual([{ a: 1, v: 2 }]);
    expect(s.abil[cd]).toBe(ready);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    expect(now(s)).toBe(g + ASSIST_ENTRY_TICKS + 1);
    let owned = false;
    for (let i = 0; i < MAX_ENTITIES; i++) if ((s.flags[i] ?? 0) & EntityFlag.alive && s.kind[i] !== EntityKind.character && s.owner[i] === 1) owned = true;
    expect(owned).toBe(true);
  });

  it('a hero without the variant falls back to its alpha row (pax variant 2)', () => {
    expect(assistRowFor('pax', 2)).toBeUndefined();
    const w = fight({ assistant: 'pax', variant: 2 });
    expect(w.state.assist[1 * ASSIST_E + AssistE.variant]).toBe(2);
    const g = call(w);
    expect(of(toCast(w, g), SimEventKind.assistCast)).toHaveLength(1);
  });

  it('leaves at call + stayTicks: assistEnded (left) and SwapBlock.assisting clear', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const stay = assistRowFor('pax', 0)?.stayTicks ?? 0;
    const g = call(w);
    run(w, stay - 1);
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(SwapBlock.assisting);
    expect(now(w.state)).toBe(g + stay);
    const evs = step(w, IDLE);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ team: 0, assistant: 1, reason: AssistEnd.left }]);
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(0);
    expect(field(w, AssistT.assistant)).toBe(0);
  });

  const cases: [string, readonly string[]][] = [['self (heal or buff)', ['heal', 'buff']], ['melee', ['melee']], ['projectile', ['range', 'omni']]];
  it.each(cases)('casts a %s ability through its own path', (_n, kinds) => {
    const { hero, variant } = pickByKind(kinds);
    const w = fight({ assistant: hero, variant });
    const g = call(w);
    const evs = toCast(w, g);
    expect(of(evs, SimEventKind.assistCast), `${hero} v${String(variant)}`).toHaveLength(1);
    const slot = assistRowFor(hero, variant)?.ability ?? 0;
    expect(w.state.abil[cooldownIdx(1, slot)]).toBe(0);
  });

  it('the caller primary press on the cast tick still casts', () => {
    const w = fight({ caller: 'pax', assistant: 'fiara', variant: 0 });
    const g = call(w);
    const evs = toCast(w, g, [Cmd.primary, 0]);
    expect(of(evs, SimEventKind.assistCast)).toHaveLength(1);
    expect(w.state.abil[cooldownIdx(0, 0)] ?? 0).toBeGreaterThan(0);
  });

  it('the assist cast leaves the caller team buffered-press flags untouched (pressUsed)', () => {
    const w = fight({ caller: 'pax', assistant: 'fiara', variant: 0 });
    const used = ARCADE_TEAM_BASE + ArcadeT.pressUsed;
    const g = call(w);
    const before = w.state.arcade[used];
    expect(of(toCast(w, g), SimEventKind.assistCast)).toHaveLength(1);
    expect(w.state.arcade[used]).toBe(before);
  });

  it('a guard-held caller fizzles the cast: no assistCast, the cooldown stays booked, the assistant still leaves', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const g = call(w);
    const evs = toCast(w, g, [Cmd.guard, 0]);
    expect(of(evs, SimEventKind.assistCast)).toEqual([]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    expect(field(w, AssistT.readyAt)).toBeGreaterThan(now(w.state));
    const ended = run(w, 80).filter((e) => e.kind === SimEventKind.assistEnded);
    expect(ended).toMatchObject([{ reason: AssistEnd.left }]);
  });

  it('a caller KO during the stay ends the assist with koSwap', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const g = call(w);
    toCast(w, g);
    w.state.hp[0] = 0;
    const evs = run(w, 3);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ team: 0, reason: AssistEnd.koSwap }]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.none);
  });
});

describe('round end and bench order', () => {
  it('an assistant still entering when a round-ending KO lands does not cast in the hold', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    call(w);
    s.hp[2] = 0;
    const evs = run(w, ASSIST_ENTRY_TICKS + 60);
    expect(of(evs, SimEventKind.ko)).not.toHaveLength(0);
    expect(of(evs, SimEventKind.assistCast)).toEqual([]);
    expect(of(evs, SimEventKind.assistEnded)).toMatchObject([{ team: 0, assistant: 1, reason: AssistEnd.roundReset }]);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.none);
  });

  it('3v3 with the first bench hero dead: the assistant is the second bench slot', () => {
    const w = fight({ assistant: 'pax', variant: 2, third: 'curomo' });
    const s = w.state;
    s.hp[1] = 0;
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.dead;
    const evs = step(w, [Cmd.assist, 0]);
    expect(of(evs, SimEventKind.assistCalled)).toMatchObject([{ team: 0, assistant: 2 }]);
    expect(field(w, AssistT.assistant)).toBe(3);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.entering);
  });
});

describe('rest pause', () => {
  function damaged(third?: string): SimWorld {
    const w = fight({ assistant: 'pax', variant: 2, third });
    const s = w.state;
    for (const id of third === undefined ? [1] : [1, 2]) {
      s.hp[id] = (s.maxHp[id] ?? 0) - 40;
      s.expireTick[id] = now(s) + REST_HEAL_EVERY;
    }
    return w;
  }

  it('the assistant gains no HP while it assists, and rests again afterwards', () => {
    const w = damaged();
    const s = w.state;
    const hp = s.hp[1];
    call(w);
    run(w, 69);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    expect(s.hp[1]).toBe(hp);
    run(w, 1 + REST_HEAL_EVERY * 3);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.none);
    expect(s.hp[1] ?? 0).toBeGreaterThan(hp ?? 0);
  });

  it('no heal at all during the stay, while the other bench hero still heals (3v3)', () => {
    const w = damaged('curomo');
    const s = w.state;
    const [a0, t0] = [s.hp[1] ?? 0, s.hp[2] ?? 0];
    call(w);
    run(w, ASSIST_ENTRY_TICKS + 20);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    expect(s.hp[1]).toBe(a0);
    expect(s.hp[2] ?? 0).toBeGreaterThan(t0);
  });
});

describe('round reset and snapshots', () => {
  it('a round reset mid-assist emits assistEnded (roundReset) and zeroes the block but keeps the variants', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    call(w);
    s.assist[at(0, AssistT.phaseUntil)] = now(s) + 100000;
    s.hp[2] = 0;
    const out: SimEvent[] = [];
    for (let i = 0; i < 3000 && of(out, SimEventKind.roundStarted).length === 0; i++) out.push(...step(w, IDLE));
    expect(of(out, SimEventKind.roundStarted)).not.toHaveLength(0);
    expect(of(out, SimEventKind.assistEnded)).toMatchObject([{ team: 0, assistant: 1, reason: AssistEnd.roundReset }]);
    for (const f of [AssistT.readyAt, AssistT.assistant, AssistT.phase, AssistT.phaseUntil, AssistT.pressTick]) expect(field(w, f)).toBe(0);
    expect(s.assist[1 * ASSIST_E + AssistE.variant]).toBe(2);
  });

  it('a snapshot restore mid-staying replays to the identical hash', () => {
    const w = fight({ assistant: 'pax', variant: 2 });
    const s = w.state;
    const g = call(w);
    toCast(w, g);
    expect(field(w, AssistT.phase)).toBe(AssistPhase.staying);
    const ring = new SnapshotRing(s, 4);
    ring.push(s, 0);
    run(w, 90);
    const h = hash(s);
    expect(ring.restoreTick(s, 0)).toBe(true);
    run(w, 90);
    expect(hash(s)).toBe(h);
  });
});
