import { describe, expect, it } from 'vitest';
import {
  Cmd, createMatch, FramePacer, hash, LockstepSession, matchWinner, ROLLBACK_WINDOW, seedSfc32, SimEventKind, step,
  type Agent, type CharacterId, type Command, type MatchSetup, type SimEvent, type UpdateResult,
} from '@core/index';
import { arcadeBot } from './arcade-setup';
import { ARCADE_RACES } from './arcade-pick';
import { decodePick, encodePick, onlineSetup, type OnlinePick } from './online-pick';
import { PlayOnce } from '../net/play-once';
import { clientBatchEvery, startInputDelay } from '../net/online-tuning';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import { createFakePair, type NetConditions } from '../../testing/net/fake-transport';

/**
 * Whole Online fights with every released hero between two sessions built as the app builds them, over links that delay,
 * jitter, lose, reorder, repeat and go dead, on pages that sleep and catch up (online-sides-stay-in-step-1228). Both sides
 * must match one straight run of the confirmed keys: hashes, winner, and the events each player was shown.
 */

/** The app compares hashes every 50 ticks; this is finer. */
const CHECK_EVERY = 25;
const POOR: NetConditions = { latency: 4, jitter: 3, loss: 0.08, duplicate: 0.03, reorder: 0.03, reorderDelay: 4 };
const AWFUL: NetConditions = { latency: 9, jitter: 8, loss: 0.25, duplicate: 0.15, reorder: 0.25, reorderDelay: 10 };

/** Keys a person would press that the AI seldom does: Supers, holds, blocks, tags, partner moves and traps. */
const GESTURES: readonly (readonly [Command, number])[] = [
  [Cmd.super, 3], [Cmd.charge, 30], [Cmd.guard, 40], [Cmd.guard, 2], [Cmd.swap1, 2], [Cmd.swap2, 2], [Cmd.cleanse, 3], [Cmd.elemental, 3],
  [Cmd.down | Cmd.cleanse, 20], [Cmd.down | Cmd.elemental, 20], [Cmd.trap, 3], [Cmd.weather, 3], [Cmd.dash, 2], [Cmd.run, 2],
  [Cmd.primary, 40], [Cmd.secondary, 40], [Cmd.super | Cmd.down, 3], [Cmd.left, 25], [Cmd.right, 25], [Cmd.up, 15],
];

/** A tick just past the end of the first round's clock. */
const FIRST_CLOCK = 4600;

/** `pm` in 1000 updates starts a gesture; with `pm` 0 nobody presses anything until the first round has run out on the clock. */
function player(setup: MatchSetup, side: 0 | 1, seed: number, pm: number): Agent {
  const bot = arcadeBot(setup, side, 2);
  const rng = seedSfc32(seed, side === 0 ? 'keys-a' : 'keys-b');
  let left = 0;
  let held = 0;
  return {
    id: bot.id,
    observe: (view, tick) => {
      if (pm === 0 && tick < FIRST_CLOCK) return 0;
      if (left === 0 && rng.int(1000) < pm) [held, left] = GESTURES[rng.int(GESTURES.length)] ?? [0, 0];
      const ai = bot.observe(view, tick);
      if (left === 0) return ai;
      left--;
      return ai | held;
    },
    save: () => bot.save(),
    load: (s) => { bot.load(s); },
  };
}

const idOf = (e: SimEvent): string => `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}:${String(e.seq)}`;

interface Fight {
  readonly host: OnlinePick;
  readonly join: OnlinePick;
  readonly net: NetConditions;
  readonly pm: number;
  readonly seed: number;
}

function fight({ host, join, net: conditions, pm, seed }: Fight) {
  const wire = (p: OnlinePick): OnlinePick => {
    const got = decodePick(encodePick(p));
    if (got === undefined) throw new Error('the pick did not decode');
    return got;
  };
  const setups = [onlineSetup(host, wire(join)), onlineSetup(wire(host), join)] as const;
  expect(setups[0]).toEqual(setups[1]);
  const net = createFakePair(seed, conditions);
  const chance = seedSfc32(seed, 'frames');
  const peers = ([0, 1] as const).map((side) => {
    const world = createMatch(setups[side]);
    const session = new LockstepSession({
      world, side, transport: side === 0 ? net.a : net.b, rollbackWindow: ROLLBACK_WINDOW, inputDelay: startInputDelay(4),
      batchEvery: clientBatchEvery(3), hashInterval: CHECK_EVERY,
    });
    /** What this player has seen and heard: each event shown, less those a correction took back. */
    const shown = new Map<string, string>();
    const update = session.update.bind(session);
    session.update = (c: Command): UpdateResult => {
      const r = update(c);
      for (const e of r.retracted) shown.delete(idOf(e));
      for (const e of r.events) shown.set(idOf(e), JSON.stringify(e));
      return r;
    };
    const deps: OnlineStepDeps = {
      world, session, agent: player(setups[side], side, seed, pm), pacer: new FramePacer(), pacing: false,
      playOnce: new PlayOnce(), launch: undefined, pause: () => undefined,
    };
    return { world, session, shown, deps, asleep: 0, owed: 0 };
  });
  let wall = 0;
  let dead = 0;
  while (!peers.every((p) => p.session.status === 'ended') && wall < 60_000) {
    wall++;
    net.advance();
    // Now and then nothing gets through for up to 1.2 s.
    if (dead === 0 && chance.int(600) === 0) {
      dead = 10 + chance.int(50);
      net.setConditions({ ...conditions, loss: 1 });
    } else if (dead > 0 && --dead === 0) net.setConditions(conditions);
    for (const p of peers) {
      // A slow page sleeps, then runs the missed updates in one go.
      if (p.asleep === 0 && chance.int(400) === 0) p.owed = p.asleep = 3 + chance.int(45);
      else if (p.asleep > 0) {
        if (--p.asleep > 0) continue;
        for (let i = 0; i < p.owed; i++) stepOnline(p.deps);
      }
      stepOnline(p.deps);
    }
  }
  return { setup: setups[0], peers };
}

/** The fight both sides should have seen: the confirmed keys stepped once, with no network and no prediction. */
function straight(setup: MatchSetup, log: readonly [readonly number[], readonly number[]], ticks: number) {
  const world = createMatch(setup);
  const events = new Map<string, string>();
  const kinds = new Set<number>();
  const marks = new Map<number, number>();
  for (let t = 0; t < ticks; t++) {
    for (const e of step(world, [log[0][t] ?? 0, log[1][t] ?? 0])) {
      events.set(idOf(e), JSON.stringify(e));
      kinds.add(e.kind);
    }
    if ((t + 1) % CHECK_EVERY === 0 || t + 1 === ticks) marks.set(t + 1, hash(world.state)); // the end tick is exchanged too
  }
  return { world, events, kinds, marks };
}

/** Plays one fight; `bad` lists everything that did not agree (empty: both players saw the same fight). */
function check(f: Fight) {
  const { setup, peers } = fight(f);
  const [a, b] = peers as [(typeof peers)[number], (typeof peers)[number]];
  const bad: string[] = [];
  const ticks = a.session.simTick;
  const truth = straight(setup, a.session.commandLog(), ticks);
  if (b.session.simTick !== ticks) bad.push(`ticks ${String(ticks)} and ${String(b.session.simTick)}`);
  const [logA, logB] = peers.map((p) => p.session.commandLog().map((l) => l.slice(0, ticks)));
  expect(logB).toEqual(logA);
  for (const p of peers) {
    const side = `side ${String(p.session.side)}`;
    const { status, desync, winner, stats } = p.session;
    if (status !== 'ended') bad.push(`${side} is ${status} at tick ${String(p.session.simTick)}`);
    if (desync) bad.push(`${side} desync ${JSON.stringify(desync)}`);
    if (winner !== matchWinner(truth.world.state)) bad.push(`${side} has winner ${String(winner)}`);
    if (stats.rollbacks === 0 && f.pm > 0) bad.push(`${side} never rolled back`);
    if (hash(p.world.state) !== hash(truth.world.state)) bad.push(`${side} final state differs`);
    const checkpoints = p.session.checkpoints();
    const off = checkpoints.find(([t, h]) => truth.marks.get(t) !== h);
    if (off) bad.push(`${side} checkpoint at tick ${String(off[0])} differs`);
    if (checkpoints.length < Math.floor(ticks / CHECK_EVERY)) bad.push(`${side} is short of checkpoints`);
    const lost = [...truth.events].filter(([k, v]) => p.shown.get(k) !== v);
    const extra = [...p.shown.keys()].filter((k) => !truth.events.has(k));
    if (lost.length + extra.length > 0) bad.push(`${side} events: ${String(lost.length)} missing or changed, ${String(extra.length)} extra`);
  }
  return { bad, kinds: truth.kinds };
}

const hero = (i: number): CharacterId => {
  const id = ARCADE_RACES[i];
  if (id === undefined) throw new Error(`no hero ${String(i)}`);
  return id;
};

/** Heroes `from`..`from + 2` against the next three; `seed` drives the link, the pages and the keys. */
const threes = (from: number, net: NetConditions, pm: number, seed: number): Fight => ({
  host: { race: hero(from), bench: [hero(from + 1), hero(from + 2)], seed: 7 + from },
  join: { race: hero(from + 3), bench: [hero(from + 4), hero(from + 5)], seed: 0 },
  net, pm, seed,
});

/** The seeds are ones whose fights end early (6 to 8 thousand ticks). */
const FIGHTS: readonly Fight[] = [
  threes(0, POOR, 30, 501),
  threes(6, AWFUL, 70, 107),
  threes(12, POOR, 110, 113),
  threes(18, AWFUL, 30, 319),
  { host: { race: hero(0), seed: 1 }, join: { race: hero(1), seed: 0 }, net: AWFUL, pm: 0, seed: 23 }, // the first round ends on the clock
];

describe('Online: two players see the same fight over a poor connection', () => {
  it('every released hero, every round and the match end agree with a straight run of the confirmed keys', () => {
    const heroes = new Set(FIGHTS.flatMap((f) => [f.host, f.join]).flatMap((p) => [p.race, ...(p.bench ?? [])]));
    expect(ARCADE_RACES.filter((h) => !heroes.has(h))).toEqual([]);
    const seen = new Set<number>();
    for (const [i, f] of FIGHTS.entries()) {
      const r = check(f);
      expect(r.bad, `fight ${String(i)}`).toEqual([]);
      for (const k of r.kinds) seen.add(k);
    }
    const moves = [
      'superStarted', 'trapPlaced', 'trapTriggered', 'elementalCast', 'cleanse', 'tagIn', 'chargeStarted', 'runStarted', 'dashed',
      'guarded', 'parried', 'ko', 'timeOver', 'roundStarted', 'matchEnded', 'otPulse',
    ] as const;
    expect(moves.filter((m) => !seen.has(SimEventKind[m]))).toEqual([]);
  });
});
