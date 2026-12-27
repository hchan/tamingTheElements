import { describe, expect, it } from 'vitest';
import { ARCADE_WORLD_BASE, ArcadeW, characterId, Cmd, createMatch, hash, ROLLBACK_WINDOW, seedSfc32, SimEventKind, step, type MatchSetup, type SimEvent } from '@core/index';
import { createFakePair, type NetConditions } from '../../testing/net/fake-transport';
import { FakeRelay } from '../../testing/net/fake-relay';
import { WebSocketTransport } from '../net/ws/transport';
import { playOnline, replayLog, type Hold, type Link } from './online-new-moves-kit';
import { onlineSetup } from './online-pick';

/**
 * A few whole Online matches on unlike links (online-many-links-check-1227): 1v1, 2v2 and 3v3, seeded random keys for both
 * players. Both peers must end like the replay of the log, no press may go missing and nothing that happened may go unheard.
 */

const TICKS = 1100;

const KEYS: Readonly<Record<string, number>> = {
  ArrowUp: Cmd.up, ArrowDown: Cmd.down, ArrowLeft: Cmd.left, ArrowRight: Cmd.right, Digit1: Cmd.primary, Digit2: Cmd.secondary,
  KeyQ: Cmd.guard, KeyE: Cmd.dash, KeyX: Cmd.super, KeyR: Cmd.weather, KeyH: Cmd.charge, KeyZ: Cmd.trap, KeyV: Cmd.elemental,
  Equal: Cmd.cleanse, Digit9: Cmd.swap1, Digit0: Cmd.swap2,
};
const TAG_BITS = Cmd.swap1 | Cmd.swap2;

const MOVES: readonly (readonly string[])[] = [
  ['Digit1'], ['Digit2'], ['Digit1'], ['Digit2'], ['KeyQ'], ['KeyE'], ['KeyH'], ['KeyZ'], ['KeyV'], ['KeyX'], ['Digit9'], ['Digit9'],
  ['Digit0'], ['KeyR'], ['Equal'], ['ArrowDown', 'KeyV'], ['ArrowDown', 'Equal'], ['Digit1', 'Digit2'], ['ArrowUp'], ['ArrowDown'],
];

/** One player's keys, one hold after another; they walk towards each other often enough to fight. */
function script(seed: number, side: 0 | 1): Hold[] {
  const rng = seedSfc32(seed * 2 + side, 'keys');
  const towards = side === 0 ? 'ArrowRight' : 'ArrowLeft';
  const out: Hold[] = [];
  for (let t = 30; t < TICKS - 80; ) {
    const walk = rng.chance(0.25);
    const codes = walk ? [towards] : (MOVES[rng.int(MOVES.length)] ?? [towards]);
    const held = walk || rng.chance(0.15) ? 12 + rng.int(30) : 4;
    out.push([t, held, ...codes]);
    t += held + 2 + rng.int(12);
  }
  return out;
}

const net = (latency: number, jitter: number, loss: number): NetConditions =>
  ({ latency, jitter, loss, duplicate: latency ? 0.02 : 0, reorder: latency ? 0.02 : 0, reorderDelay: 3 });

const fake = (seed: number, conditions: NetConditions): Link => createFakePair(seed, conditions);

/** Every 400 updates nothing at all gets through for 45 of them. */
function blackouts(seed: number): Link {
  const conditions = net(3, 1, 0.01);
  const pair = createFakePair(seed, conditions);
  let wall = 0;
  return {
    a: pair.a, b: pair.b,
    advance: () => {
      const at = wall++ % 400;
      if (at === 200) pair.setConditions({ ...conditions, loss: 1 });
      if (at === 245) pair.setConditions(conditions);
      pair.advance();
    },
  };
}

/** The relay, where one side at a time gets everything 700 ms late in one burst (TCP head-of-line blocking). */
function stallingRelay(seed: number): Link {
  const clock = { ms: 0 };
  const relay = new FakeRelay(clock, seed, { latencyMs: 80, jitterMs: 30, duplicate: 0.01 });
  let wall = 0;
  return {
    a: new WebSocketTransport(relay.a, () => clock.ms),
    b: new WebSocketTransport(relay.b, () => clock.ms),
    advance: () => {
      clock.ms += 20;
      if (++wall % 250 === 200) relay.stall(wall % 500 === 200 ? relay.a : relay.b, clock.ms + 700);
      relay.advance();
    },
  };
}

interface Match {
  readonly name: string;
  readonly seed: number;
  readonly teams: readonly [readonly string[], readonly string[]];
  readonly link: (seed: number) => Link;
  /** No delay at all: nothing is predicted, so effects and sounds match the replay exactly. */
  readonly exact?: boolean;
}

const MATCHES: readonly Match[] = [
  { name: '1v1, clean link', seed: 201, teams: [['curomo'], ['rokcore']], link: (s) => fake(s, net(0, 0, 0)), exact: true },
  { name: '2v2, 120 ms', seed: 202, teams: [['fiara', 'lavax'], ['sindarosa', 'pax']], link: (s) => fake(s, net(6, 1, 0)) },
  { name: '3v3, 200 ms with jitter', seed: 203, teams: [['wispera', 'morblass', 'quarrak'], ['nykra', 'cyclonius', 'treenoc']], link: (s) => fake(s, net(10, 4, 0.01)) },
  { name: '1v1, 10 percent loss', seed: 204, teams: [['pax'], ['fiara']], link: (s) => fake(s, net(4, 3, 0.1)) },
  { name: '2v2, a relay that stalls', seed: 205, teams: [['rokcore', 'wispera'], ['lavax', 'curomo']], link: stallingRelay },
  { name: '3v3, blackouts', seed: 209, teams: [['brazgor', 'abyssor', 'durrok'], ['ouroth', 'zephra', 'kindrel']], link: blackouts },
];

const setupOf = ({ seed, teams }: Match): MatchSetup => {
  const pick = ([lead = '', ...bench]: readonly string[]) => ({ race: characterId(lead), bench: bench.map((h) => characterId(h)), seed });
  return onlineSetup(pick(teams[0]), pick(teams[1]));
};

/** Ticks of the confirmed match on which the sim read no commands (hit-stop, KO slow motion). */
function heldTicks(setup: MatchSetup, log: readonly [readonly number[], readonly number[]]): boolean[] {
  const world = createMatch(setup);
  // The game clock stands still on exactly those ticks.
  const clock = (): number => world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0;
  return log[0].map((cmd, t) => {
    const before = clock();
    step(world, [cmd, log[1][t] ?? 0]);
    return clock() === before;
  });
}

/** What went wrong with the presses of one side: nothing, when empty. */
function lostPresses(plan: readonly Hold[], log: readonly number[], held: readonly boolean[]): string[] {
  const out: string[] = [];
  for (const [from, ticks, ...codes] of plan) {
    const bits = codes.reduce((m, c) => m | (KEYS[c] ?? 0), 0);
    const has = (t: number): boolean => ((log[t] ?? 0) & bits) === bits;
    const range = (to: number): number[] => Array.from({ length: Math.max(0, Math.min(to, log.length) - from) }, (_, i) => from + i);
    if (from + 40 > log.length) continue;
    if ((bits & TAG_BITS) !== 0) {
      if (!range(from + 40).some((t) => has(t) && !held[t])) out.push(`${String(from)} ${codes.join('+')}: never on a tick the sim reads`);
      continue;
    }
    const first = range(from + ticks).find(has);
    if (first === undefined) out.push(`${String(from)} ${codes.join('+')}: lost`);
    else if (range(from + ticks).some((t) => t > first && !has(t))) out.push(`${String(from)} ${codes.join('+')}: let go while held`);
  }
  return out;
}

const tally = (keys: readonly string[]): Map<string, number> => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>());
const eventKey = (e: SimEvent): string => `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}`;
/** The entries of `real` that `heard` has fewer of. */
const missing = (real: readonly string[], heard: readonly string[]): string[] => {
  const got = tally(heard);
  return [...tally(real)].filter(([k, n]) => (got.get(k) ?? 0) < n).map(([k]) => k);
};

/**
 * The events of `real` nobody heard. PlayOnce shows a hit that a rollback moved by a few ticks once, on the tick it was
 * first predicted, so what has no twin on its own tick may be paired with one spare showing of the same thing close by.
 */
const unheard = (real: readonly SimEvent[], shown: readonly SimEvent[]): string[] => {
  const spare = [...shown];
  const take = (e: SimEvent, reach: number): boolean => {
    const at = spare.findIndex((s) => s.sourceId === e.sourceId && s.kind === e.kind && Math.abs(s.tick - e.tick) <= reach);
    if (at >= 0) spare.splice(at, 1);
    return at >= 0;
  };
  return real.filter((e) => !take(e, 0)).filter((e) => !take(e, ROLLBACK_WINDOW)).map(eventKey);
};

describe('Online: many matches on unlike links', () => {
  it.each(MATCHES)('$name (seed $seed)', (match) => {
    const setup = setupOf(match);
    const plan = [script(match.seed, 0), script(match.seed, 1)] as const;
    const peers = playOnline({ host: setup, join: setup }, match.link(match.seed), { plan, ticks: TICKS, gameClock: true });
    const [host, join] = peers;
    const log = host.session.commandLog();
    const truth = replayLog(setup, log);

    for (const p of peers) {
      expect(p.session.status).toBe('ended');
      expect(p.session.desync).toBeUndefined();
    }
    expect(join.session.simTick).toBe(host.session.simTick);
    expect(join.session.commandLog()).toEqual(log);
    expect(join.session.checkpoints()).toEqual(host.session.checkpoints());
    expect([hash(host.world.state), hash(join.world.state)]).toEqual([truth.hash, truth.hash]);

    const held = heldTicks(setup, log);
    expect(lostPresses(plan[0], log[0], held)).toEqual([]);
    expect(lostPresses(plan[1], log[1], held)).toEqual([]);

    expect(truth.casts.length).toBeGreaterThan(5);
    expect(truth.events.some((e) => e.kind === SimEventKind.damage)).toBe(true);
    if (match.teams[0].length > 1) expect(truth.events.some((e) => e.kind === SimEventKind.tagIn)).toBe(true);
    for (const p of peers) {
      if (match.exact) {
        expect(p.shown.map(eventKey)).toEqual(truth.events.map(eventKey));
        expect(p.casts).toEqual(truth.casts);
      } else {
        expect(p.session.stats.rollbacks).toBeGreaterThan(0);
        expect(unheard(truth.events, p.shown)).toEqual([]);
        expect(missing(truth.casts, p.casts)).toEqual([]);
      }
    }
  });
});
