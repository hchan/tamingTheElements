import { describe, expect, it } from 'vitest';
import {
  CatchUp, Cmd, createMatch, DEFAULT_TIMEOUT_TICKS, FramePacer, hash, LockstepSession, ROLLBACK_WINDOW, seedSfc32, step,
  type CharacterId, type Command, type MatchSetup, type UpdateResult,
} from '@core/index';
import { createFakePair, type NetConditions } from '../../testing/net/fake-transport';
import { KeyboardAgent } from '../input/keyboard-agent';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import { clientBatchEvery, driverLimits, startInputDelay } from '../net/online-tuning';
import { PlayOnce } from '../net/play-once';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import { ARCADE_RACES } from './arcade-pick';
import { onlineSetup } from './online-pick';

/**
 * Seeded random Online matches to their natural end (online-survives-random-play-1228). Two sessions, each on a page with
 * the real 50 Hz driver, catch-up, keyboard agent and online step, at its own frame rate, sleeping now and then as a hidden
 * tab does, over a link that delays, loses, repeats, reorders and goes dead. Both must end alike, every press must land
 * once, nothing held may grow without bound, and whoever stays behind a leaver gets one result.
 * For a longer hunt set TTE_RANDOM_SEEDS (matches of each team size) and TTE_FIRST (the first seed).
 */

const HUNT = Number(import.meta.env['TTE_RANDOM_SEEDS'] ?? 0);
const FIRST = Number(import.meta.env['TTE_FIRST'] ?? 1);
/** Team size and seed of the everyday matches: short fights (7 to 10 thousand ticks) over links that lose 8 to 25 %. */
const QUICK = [[1, 3], [2, 4], [3, 5]] as const;

const KEYS: Readonly<Record<string, Command>> = {
  ArrowUp: Cmd.up, ArrowDown: Cmd.down, ArrowLeft: Cmd.left, ArrowRight: Cmd.right, Digit1: Cmd.primary, Digit2: Cmd.secondary,
  KeyQ: Cmd.guard, KeyE: Cmd.dash, KeyX: Cmd.super, KeyR: Cmd.weather, KeyH: Cmd.charge, KeyZ: Cmd.trap, KeyV: Cmd.elemental,
  Equal: Cmd.cleanse, Digit9: Cmd.swap1, Digit0: Cmd.swap2,
};
/** Keys whose every press is checked: a direction let go during a wait is not kept, and a Tag is sent again in a hit-stop. */
const COUNTED = ['Digit1', 'Digit2', 'KeyQ', 'KeyE', 'KeyX', 'KeyR', 'KeyH', 'KeyZ', 'KeyV', 'Equal'];
const OTHER = ['Digit9', 'Digit0', 'ArrowUp', 'ArrowDown'];
/** A press must show in the confirmed commands within this many ticks of the tick that was next when it was made. */
const SLACK = 8;

const LINKS: readonly NetConditions[] = [
  { latency: 0, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 },
  { latency: 2, jitter: 1, loss: 0.01, duplicate: 0.01, reorder: 0.01, reorderDelay: 3 },
  { latency: 6, jitter: 4, loss: 0.08, duplicate: 0.05, reorder: 0.05, reorderDelay: 5 },
  { latency: 10, jitter: 8, loss: 0.25, duplicate: 0.15, reorder: 0.25, reorderDelay: 10 },
  { latency: 16, jitter: 3, loss: 0.02, duplicate: 0, reorder: 0.02, reorderDelay: 6 },
];
/** Milliseconds a frame: 144, 60, 30, 20 and 9 frames a second. */
const FRAMES = [6.9, 16.7, 33.3, 50, 110];

interface Press {
  readonly bit: Command;
  readonly stamp: number;
}

const pick = <T>(list: readonly T[], at: number): T => list[at] as T;

function page(setup: MatchSetup, side: 0 | 1, link: ReturnType<typeof createFakePair>, seed: number, now: () => number) {
  const rng = seedSfc32(seed, side === 0 ? 'page-a' : 'page-b');
  const world = createMatch(setup);
  const transport = side === 0 ? link.a : link.b;
  const session = new LockstepSession({ world, side, transport, rollbackWindow: ROLLBACK_WINDOW, inputDelay: startInputDelay(4), batchEvery: clientBatchEvery(3) });
  const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, clock: () => session.simTick });
  const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: new PlayOnce(), launch: undefined, pause: () => undefined };
  const presses: Press[] = [];
  /** Presses of each key no command has shown yet: two are owed at most. */
  const owed = new Map<string, number>();
  let taken = 0;
  /** Presses made since the last update: a hidden tab drops these with the keys. */
  let unread: { readonly code: string; readonly press: Press }[] = [];
  let terminal: string | undefined;
  const bad: string[] = [];
  const update = session.update.bind(session);
  session.update = (c: Command): UpdateResult => {
    const r = update(c);
    if (r.inputAccepted) {
      for (const [code, n] of owed) if (n > 0 && (c & ~taken & (KEYS[code] ?? 0)) !== 0) owed.set(code, n - 1);
      taken = c;
    }
    unread = [];
    const over = ['ended', 'forfeit', 'desync'].includes(r.status) ? `${r.status} ${String(session.winner)}` : undefined;
    if (terminal !== undefined && over !== terminal) bad.push(`the result changed from ${terminal} to ${over ?? r.status}`);
    terminal ??= over;
    return r;
  };
  const catchUp = new CatchUp();
  let stepped = false;
  const advance = (): boolean => {
    const r = stepOnline(deps);
    if (r.stepped !== undefined) stepped = r.stepped;
    return stepped;
  };
  const driver = new FixedStepDriver({ tick: () => { catchUp.repay(advance(), advance); }, now, ...driverLimits(true) });

  const down = new Map<string, number>();
  const rest = new Map<string, number>();
  const key = (type: 'down' | 'up', code: string): void => { agent.handle({ type, code, shiftKey: false, ctrlKey: false, repeat: false }); };
  const towards = side === 0 ? 'ArrowRight' : 'ArrowLeft';
  const away = side === 0 ? 'ArrowLeft' : 'ArrowRight';
  /** Lets go of keys whose time is up and now and then presses another, as hands do between two frames. */
  const hands = (): void => {
    const t = now();
    for (const [code, until] of down) if (t >= until) { down.delete(code); rest.set(code, t + 30 + rng.int(60)); key('up', code); }
    if (rng.int(100) >= 30) return;
    const roll = rng.int(10);
    const code = roll < 3 ? towards : roll === 3 ? away : roll === 4 ? pick(OTHER, rng.int(OTHER.length)) : pick(COUNTED, rng.int(COUNTED.length));
    if (down.has(code) || t < (rest.get(code) ?? 0)) return;
    down.set(code, t + (roll < 4 ? 100 + rng.int(900) : rng.int(8) === 0 ? 200 + rng.int(800) : 30 + rng.int(80)));
    key('down', code);
    const n = owed.get(code) ?? 0;
    if (!COUNTED.includes(code) || n >= 2) return;
    owed.set(code, n + 1);
    const press = { bit: KEYS[code] ?? 0, stamp: session.nextStampTick };
    presses.push(press);
    unread.push({ code, press });
  };
  let period = pick(FRAMES, rng.int(FRAMES.length));
  let next = rng.int(20);
  let awake = 0;
  let woke = -Infinity;
  return {
    session, world, presses, bad,
    get next() { return next; },
    /** Hidden, or back so lately that the other side may not have heard it yet. */
    get maybeAsleep() { return awake !== 0 || now() - woke < 2000; },
    frame: (): void => {
      // A hidden tab: the page says so, lets go of every key and draws nothing for a while.
      if (rng.int(1500) === 0 && awake === 0) {
        awake = now() + 200 + rng.int(2500);
        next = awake;
        session.setHidden(true);
        // A press the game never read is dropped with the keys, as the page does.
        for (const u of unread.splice(0)) {
          presses.splice(presses.indexOf(u.press), 1);
          owed.set(u.code, (owed.get(u.code) ?? 1) - 1);
        }
        agent.releaseAll();
        down.clear();
        return;
      }
      if (awake !== 0) { awake = 0; woke = now(); session.setHidden(false); }
      if (rng.int(500) === 0) period = pick(FRAMES, rng.int(FRAMES.length));
      hands();
      driver.frame();
      next = now() + period * (0.8 + rng.int(41) / 100);
    },
    /** The most of anything waiting: our inputs, theirs, and packets not yet read. */
    held: (): number => {
      const s = session.captureSnapshot();
      return Math.max(s.local.length, s.remote.length, (transport as unknown as { readonly inbox: readonly unknown[] }).inbox.length);
    },
  };
}

type Page = ReturnType<typeof page>;

const over = (p: Page): boolean => ['ended', 'forfeit', 'desync'].includes(p.session.status);

/** Every counted press needs its own rising edge soon after it, and every rising edge needs a press. */
function pressFaults(p: Page, log: readonly number[]): string[] {
  const out: string[] = [];
  for (const code of COUNTED) {
    const bit = KEYS[code] ?? 0;
    const edges = log.flatMap((c, i) => ((c & bit) !== 0 && ((log[i - 1] ?? 0) & bit) === 0 ? [i] : []));
    const stamps = p.presses.filter((x) => x.bit === bit).map((x) => x.stamp);
    let at = 0;
    for (const stamp of stamps) {
      if (stamp + SLACK >= log.length) break;
      const e = edges[at];
      if (e !== undefined && e >= stamp && e <= stamp + SLACK) at++;
      else if (e !== undefined && e < stamp) { out.push(`${code} pressed unasked at tick ${String(e)}`); at++; }
      else out.push(`${code} lost at tick ${String(stamp)}`);
    }
    const last = Math.max(0, ...stamps);
    if (edges.slice(at).some((e) => e > last + SLACK)) out.push(`${code} pressed unasked after tick ${String(last)}`);
  }
  return out;
}

function setupOf(seed: number, size: number): MatchSetup {
  const rng = seedSfc32(seed, 'teams');
  const pool = [...ARCADE_RACES];
  const draw = (): CharacterId => pool.splice(rng.int(pool.length), 1)[0] as CharacterId;
  const team = () => ({ race: draw(), bench: Array.from({ length: size - 1 }, draw), seed: seed >>> 0 });
  return onlineSetup(team(), team());
}

interface Leaver {
  readonly side: 0 | 1;
  readonly afterMs: number;
  /** Concedes on the way out; else it just stops. */
  readonly says: boolean;
}

/** One match; with `leaver` that side stops for good after so many milliseconds. */
function play(seed: number, size: number, leaver?: Leaver) {
  const setup = setupOf(seed, size);
  const chance = seedSfc32(seed, 'match');
  const conditions = pick(LINKS, chance.int(LINKS.length));
  const link = createFakePair(seed, conditions);
  let now = 0;
  const pages = [page(setup, 0, link, seed, () => now), page(setup, 1, link, seed, () => now)] as const;
  const stays = leaver ? pick<Page>(pages, 1 - leaver.side) : undefined;
  let nextNet = 0;
  let dead = 0;
  let peak = 0;
  let left: { readonly updates: number; readonly asleep: boolean } | undefined;
  const here = (p: Page): boolean => left === undefined || p === stays;
  while (!pages.filter(here).every(over) && now < 900_000) {
    now = Math.min(nextNet, ...pages.filter(here).map((p) => p.next));
    if (leaver && !left && now >= leaver.afterMs) {
      const gone = pick<Page>(pages, leaver.side);
      left = { updates: stays?.session.stats.updates ?? 0, asleep: gone.maybeAsleep };
      if (leaver.says) gone.session.forfeit();
      continue;
    }
    if (now >= nextNet) {
      nextNet += 20;
      link.advance();
      // Now and then nothing gets through for up to 1.2 s.
      if (dead === 0 && chance.int(700) === 0) {
        dead = 5 + chance.int(56);
        link.setConditions({ ...conditions, loss: 1 });
      } else if (dead > 0 && --dead === 0) link.setConditions(conditions);
      // A page that is gone reads nothing more: only what one still here holds counts.
      if (link.now % 250 === 0) peak = Math.max(peak, ...pages.filter(here).map((p) => p.held()));
    }
    for (const p of pages) if (here(p) && now >= p.next) p.frame();
  }
  const waited = (stays?.session.stats.updates ?? 0) - (left?.updates ?? 0);
  const endMs = now;
  // Whoever stays runs on a while: the result must not change.
  if (stays) for (let i = 0; i < 100; i++) { now += 20; link.advance(); stays.frame(); }
  return { setup, pages, peak, stays, waited, left, endMs };
}

function agree(seed: number, size: number): string[] {
  const { setup, pages, peak } = play(seed, size);
  const [a, b] = pages;
  const bad = [...a.bad, ...b.bad];
  const ticks = a.session.simTick;
  if (a.session.status !== 'ended' || b.session.status !== 'ended') return [...bad, `${a.session.status} and ${b.session.status} at tick ${String(ticks)}`];
  if (b.session.simTick !== ticks) bad.push(`ticks ${String(ticks)} and ${String(b.session.simTick)}`);
  if (a.session.winner !== b.session.winner) bad.push(`winners ${String(a.session.winner)} and ${String(b.session.winner)}`);
  const logs = pages.map((p) => p.session.commandLog().map((l) => l.slice(0, ticks)));
  if (JSON.stringify(logs[0]) !== JSON.stringify(logs[1])) bad.push('command logs differ');
  const world = createMatch(setup);
  for (let t = 0; t < ticks; t++) step(world, [logs[0]?.[0]?.[t] ?? 0, logs[0]?.[1]?.[t] ?? 0]);
  if (hash(a.world.state) !== hash(world.state) || hash(b.world.state) !== hash(world.state)) bad.push('final state differs from the replay');
  pages.forEach((p, side) => bad.push(...pressFaults(p, logs[0]?.[side] ?? []).map((f) => `side ${String(side)}: ${f}`)));
  if (peak > 300) bad.push(`${String(peak)} items held`);
  return bad;
}

/** A leaver at a random moment (in a hunt, half of them in the last 3 s): the side that stays gets one result, in time. */
function leave(seed: number, size: number): string[] {
  const rng = seedSfc32(seed, 'leave');
  const nearEnd = HUNT > 0 && seed % 2 === 0;
  const full = nearEnd ? play(seed, size) : undefined;
  const leaver: Leaver = { side: rng.int(2) as 0 | 1, afterMs: full ? full.endMs - rng.int(3000) : 100 + rng.int(40_000), says: rng.int(2) === 0 };
  const { stays, waited, peak, left } = play(seed, size, leaver);
  if (!stays || !left) return full ? [] : ['nobody left'];
  const bad = [...stays.bad];
  const { status, forfeitReason, winner, side } = stays.session;
  if (status === 'ended') {
    if (full && winner !== full.pages[0].session.winner) bad.push(`ended with winner ${String(winner)}`);
  } else if (forfeitReason === 'timeout') {
    if (winner !== null) bad.push(`a timeout with winner ${String(winner)}`);
  } else if (forfeitReason !== 'remote-conceded' || winner !== side) bad.push(`left with ${status} ${String(forfeitReason)}, winner ${String(winner)}`);
  // 5 s of silence; 30 s when the leaver was never heard from, or the last word from it was that its tab was hidden.
  const allowed = left.asleep || leaver.afterMs < 3000 ? 1500 + DEFAULT_TIMEOUT_TICKS : DEFAULT_TIMEOUT_TICKS + 100;
  if (waited > allowed) bad.push(`waited ${String(waited)} updates`);
  if (peak > 300) bad.push(`${String(peak)} items held`);
  return bad;
}

const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => FIRST + i);

describe('Online: seeded random matches on a bad network', () => {
  const hunted = seeds(HUNT || 1).flatMap((s) => [1, 2, 3].map((size) => [size, s] as const));
  it.each(HUNT || import.meta.env['TTE_FIRST'] ? hunted : QUICK)('team size %i, seed %i: both end alike, every press landing once', (size, seed) => {
    expect(agree(seed * 10 + size, size)).toEqual([]);
  }, 240_000);

  it('a leaver at a random moment leaves the other exactly one result', () => {
    for (const seed of seeds(HUNT ? HUNT * 10 : 6)) expect(leave(seed, 1 + (seed % 3)), `seed ${String(seed)}`).toEqual([]);
  }, Math.max(240_000, HUNT * 120_000));
});
