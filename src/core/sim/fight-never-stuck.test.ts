import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../data/abilities-all';
import { CHARACTERS } from '../data/characters';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS, type SimFlags } from '../flags';
import { seedSfc32 } from '../rng/seed';
import { inFight, isFrozen, now } from './clock';
import { Cmd } from './commands';
import { SimEventKind } from './events';
import { createMatch } from './match';
import { EntityFlag, EntityKind, MAX_ENTITIES } from './state';
import { step } from './step';
import { isReady } from './systems/arcade/stun';
import { applyWound, WOUND_PULSE_TICKS } from './systems/arcade/wound';
import { hasEnded } from './systems/end';
import { controlledId } from './systems/movement';
import type { SimWorld } from './world';

/**
 * Whole matches under the live rules with random legal inputs: every released hero, team sizes 1 to 3, both sides,
 * played to a result. The property tests stop after short streams of legacy heroes; this one checks that no fight gets stuck.
 */
const LIVE: SimFlags = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true, withWeather: true };
const MAX_MATCH_TICKS = 30_000;
/** Longest run of unfrozen fight ticks the hero on the field may stay unable to act. */
const MAX_BUSY_TICKS = 400;
const MAX_LIVE_OBJECTS = 100;
const ACTIONS = [
  Cmd.primary, Cmd.primary, Cmd.secondary, Cmd.secondary, Cmd.trap, Cmd.dash, Cmd.guard, Cmd.super, Cmd.weather,
  Cmd.charge, Cmd.run, Cmd.elemental, Cmd.cleanse, Cmd.assist, Cmd.swap1, Cmd.swap2,
] as const;

/** Walks at the foe and holds a random button for a few ticks. */
function player(seed: number, team: number): (w: SimWorld) => number {
  const rng = seedSfc32(seed, `player${String(team)}`);
  let held = 0;
  let left = 0;
  return (w) => {
    if (left-- <= 0) {
      held = ACTIONS[rng.int(ACTIONS.length)] ?? 0;
      left = 1 + rng.int(8);
    }
    const me = controlledId(w, team);
    const foe = controlledId(w, 1 - team);
    if (me < 0 || foe < 0) return held;
    const dx = (w.state.x[foe] ?? 0) - (w.state.x[me] ?? 0);
    const dy = (w.state.y[foe] ?? 0) - (w.state.y[me] ?? 0);
    const walk = (Math.abs(dx) > 60 ? (dx > 0 ? Cmd.right : Cmd.left) : 0) | (Math.abs(dy) > 30 ? (dy > 0 ? Cmd.down : Cmd.up) : 0);
    return walk | (left > 0 ? held : 0);
  };
}

/** Plays match `i` to its result; returns the first broken state seen, or ''. */
function playMatch(i: number): string {
  const size = 1 + (i % 3);
  const roster = (first: number) => Array.from({ length: size }, (_, k) => ({
    character: characterId(CHARACTERS[(first + k * 5) % CHARACTERS.length]?.id ?? 'fiara'), xp: 0, lifePm: 120,
  }));
  const flags: SimFlags = { ...LIVE, withCrowdControl: i % 2 === 1, yAssist: size > 1 };
  const w = createMatch({ simVersion: 1, seed: 1000 + i, flags, chapter: 1, difficulty: 1, p1: roster(i), p2: roster(i + 13) });
  const s = w.state;
  const inputs = [player(1000 + i, 0), player(1000 + i, 1)] as const;
  const busy = [0, 0];
  let results = 0;
  for (let t = 0; t < MAX_MATCH_TICKS; t++) {
    const at = `match ${String(i)} tick ${String(t)}`;
    for (const e of step(w, [inputs[0](w), inputs[1](w)])) if (e.kind === SimEventKind.matchEnded) results++;
    if (hasEnded(s)) return results === 1 ? '' : `${at}: ${String(results)} results`;
    let objects = 0;
    const living = [0, 0];
    const onField = [0, 0];
    for (let id = 0; id < MAX_ENTITIES; id++) {
      const f = s.flags[id] ?? 0;
      if ((f & EntityFlag.alive) === 0) continue;
      if (s.kind[id] !== EntityKind.character) {
        objects++;
        continue;
      }
      const hp = s.hp[id] ?? Number.NaN;
      if (!Number.isFinite(hp) || hp > (s.maxHp[id] ?? 0)) return `${at}: hero ${String(id)} health ${String(hp)}`;
      const team = s.team[id] ?? 0;
      const benched = (f & EntityFlag.benched) !== 0;
      if ((f & EntityFlag.dead) !== 0) {
        if (!benched) return `${at}: knocked-out hero ${String(id)} still on the field`;
        continue;
      }
      living[team] = (living[team] ?? 0) + 1;
      if (benched) continue;
      onField[team] = (onField[team] ?? 0) + 1;
      if (inFight(s) && !isFrozen(s)) busy[team] = isReady(s, id) ? 0 : (busy[team] ?? 0) + 1;
      if ((busy[team] ?? 0) > MAX_BUSY_TICKS) return `${at}: hero ${String(id)} cannot act`;
    }
    for (const team of [0, 1]) {
      if (onField[team] !== ((living[team] ?? 0) > 0 ? 1 : 0)) return `${at}: team ${String(team)} has ${String(onField[team])} on the field`;
    }
    if (objects > MAX_LIVE_OBJECTS) return `${at}: ${String(objects)} projectiles, traps and effects`;
  }
  return `match ${String(i)}: no result after ${String(MAX_MATCH_TICKS)} ticks`;
}

/** A live fight, stepped to the `fight` phase, with no one having pressed anything. */
function fightOf(p1: readonly string[], p2: readonly string[]): SimWorld {
  const roster = (ids: readonly string[]) => ids.map((c) => ({ character: characterId(c), xp: 0 }));
  const w = createMatch({ simVersion: 1, seed: 1, flags: LIVE, chapter: 1, difficulty: 1, p1: roster(p1), p2: roster(p2) });
  while (!inFight(w.state)) step(w, [0, 0]);
  return w;
}

/** Wispera is knocked out with a Steal Health swing still out, then the foe walks into it (`hide`: in Molten Hide). */
function swingOfTheKnockedOut(hide: boolean): { landed: boolean; hp: number | undefined } {
  const w = fightOf(['wispera', 'kindrel'], ['brazgor']);
  const s = w.state;
  step(w, [Cmd.secondary, hide ? Cmd.secondary : 0]);
  const swing = s.kind.findIndex((kind, id) => kind === EntityKind.melee && s.owner[id] === 0 && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0);
  s.hp[0] = 0; // the caster is knocked out with the swing still out
  step(w, [0, 0]);
  const foe = controlledId(w, 1);
  s.x[foe] = s.x[swing] ?? 0;
  s.y[foe] = s.y[swing] ?? 0;
  let landed = false;
  for (let t = 0; t < 8; t++) for (const e of step(w, [0, 0])) if (e.kind === SimEventKind.hitConfirmed && e['target'] === foe) landed = true;
  return { landed, hp: s.hp[0] };
}

describe('no fight gets stuck', () => {
  it('every released hero plays a whole match to one result, on both sides, with 1 to 3 heroes a team', () => {
    const broken = CHARACTERS.map((_, i) => playMatch(i)).filter((m) => m !== '');
    expect(broken).toEqual([]);
  });

  it('a wound stops hurting once the round is decided', () => {
    const w = fightOf(['vortigal'], ['kindrel']);
    const s = w.state;
    const rake = ALL_ABILITIES.find((a) => a.id === 'talon-rake');
    if (rake) applyWound(s, 0, 1, rake);
    s.hp[0] = 0; // the wounder is knocked out on the next tick
    s.hp[1] = 2; // one pulse would take the winner
    let hurt = 0;
    let decided = false;
    let over = false;
    for (let t = 0; t < 600 && !over; t++) {
      for (const e of step(w, [0, 0])) {
        if (e.kind === SimEventKind.ko) decided = true;
        if (e.kind === SimEventKind.damage && decided && e['target'] === 1) hurt++;
        if (e.kind === SimEventKind.roundStarted || e.kind === SimEventKind.matchEnded) over = true;
      }
    }
    expect({ decided, over, hurt }).toEqual({ decided: true, over: true, hurt: 0 });
  });

  it('a wound that finishes a benched hero knocks it out, even on the tick its rest heal is due', () => {
    const w = fightOf(['vortigal'], ['kindrel', 'brazgor']);
    const s = w.state;
    const bench = s.kind.findIndex((kind, id) => kind === EntityKind.character && s.team[id] === 1 && ((s.flags[id] ?? 0) & EntityFlag.benched) !== 0);
    const rake = ALL_ABILITIES.find((a) => a.id === 'talon-rake');
    if (rake) applyWound(s, 0, bench, rake);
    s.hp[bench] = 1;
    s.expireTick[bench] = now(s) + WOUND_PULSE_TICKS; // the rest heal falls due with the first pulse
    const dealt: unknown[] = [];
    for (let t = 0; t < WOUND_PULSE_TICKS + 5; t++) {
      for (const e of step(w, [0, 0])) if (e.kind === SimEventKind.damage && e['target'] === bench) dealt.push(e['amount']);
    }
    const out = ((s.flags[bench] ?? 0) & EntityFlag.dead) !== 0;
    expect({ out, hp: s.hp[bench], dealt }).toEqual({ out: true, hp: 0, dealt: [1] });
  });

  it('a knocked-out hero gets no health back from a swing it still has out', () => {
    expect(swingOfTheKnockedOut(false)).toEqual({ landed: true, hp: 0 });
  });

  it('a knocked-out hero loses no health to Molten Hide when a swing it still has out lands', () => {
    expect(swingOfTheKnockedOut(true)).toEqual({ landed: true, hp: 0 });
  });
});
