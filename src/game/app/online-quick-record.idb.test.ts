// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import { createSaveStore } from '../platform/storage/create-save-store';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { resetRestMemory } from './online-quick-model';
import { WALL } from './online-quick-kit';
import { RATING_START, recordMatch, seasonId } from './rating-elo';

/**
 * What the Online record remembers (progress-records-true-1228): two real Online screens, the real IndexedDB save store. The
 * two players share this one window, so their results land in the same save: one fight left by one player is one win (the
 * stayer's) and one loss (the leaver's).
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

globalThis.indexedDB = new IDBFactory();

const SEASON = seasonId(new Date(WALL).toISOString()) ?? '';

beforeEach(async () => {
  await saves().clear();
  window.localStorage.clear();
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=1000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** Lets the save store's IndexedDB requests finish (they run on real macrotasks, not on the faked timers). */
async function settle(): Promise<void> {
  const { setImmediate } = globalThis as unknown as { setImmediate: (fn: (v: unknown) => void) => void };
  for (let i = 0; i < 40; i++) await new Promise((r) => { setImmediate(r); });
}

const saves = () => createSaveStore(() => WALL);

async function ladder() {
  await settle();
  const r = await saves().load();
  if (!r.ok) throw new Error(r.error.kind);
  return r.value.ladder;
}

async function fighting(late = false): Promise<{ w: OnlineWorld; a: Player; b: Player; pageHide: (() => void)[] }> {
  const pageHide: (() => void)[] = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, o) => {
    if (type === 'pagehide') pageHide.push(fn as () => void);
    add(type, fn, o);
  });
  const w = new OnlineWorld(new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 }));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  b.hidden = late; // a late opponent: their arena is up but runs no frame, so nothing of theirs arrives
  a.click('quickReady');
  b.click('quickReady');
  await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
  return { w, a, b, pageHide };
}

/** A draw between equals moves nothing, so this starts above the opponent's assumed rating: each recorded draw costs points. */
async function seedAbove() {
  const start = { season: SEASON, rating: RATING_START + 200, wins: 0, losses: 0 };
  const seeded = await saves().load();
  if (!seeded.ok) throw new Error(seeded.error.kind);
  const saved = await saves().save({ ...seeded.value, ladder: start });
  expect(saved.ok).toBe(true);
  return start;
}

type Leave = (w: OnlineWorld, a: Player, pageHide: (() => void)[]) => void | Promise<void>;

/** The stayer's result is saved before the first player opens Online again (the two share a save here). */
async function openAgain(w: OnlineWorld): Promise<void> {
  await w.run(1000);
  await settle();
  w.reload(0);
}

const WAYS: readonly { name: string; leave: Leave }[] = [
  { name: 'presses Leave', leave: (_w, a) => { a.click('quickLeave'); } },
  { name: 'goes Back (the screen is left)', leave: (w) => { w.reload(0); } },
  {
    name: 'closes or reloads the page, then opens Online again',
    leave: async (w, a, pageHide) => {
      pageHide[0]?.();
      a.arena?.destroy();
      await openAgain(w);
    },
  },
  {
    name: 'leaves a page the browser keeps and shows again',
    leave: async (w, _a, pageHide) => {
      pageHide[0]?.();
      await w.run(40); // the old arena runs on: its session reports the concede to a screen that is still mounted
      await settle();
      await openAgain(w);
    },
  },
];

describe('Online record: leaving a running fight', () => {
  it.each(WAYS)('$name: the leaver takes the loss the stayer wins', async ({ leave }) => {
    const { w, a, pageHide } = await fighting();
    await w.run(3000);
    await leave(w, a, pageHide);
    await settle();
    await w.run(1000);
    expect(await ladder()).toMatchObject({ wins: 1, losses: 1 });
    w.reload(0); // the note is settled once: opening Online again adds nothing
    await w.run(1000);
    expect(await ladder()).toMatchObject({ wins: 1, losses: 1 });
    w.dispose();
  });

  it('nothing is taken for leaving while the opponent is gone', async () => {
    const { w, a, b } = await fighting();
    await w.run(3000);
    b.link.cut(8000);
    await w.run(1500);
    a.click('quickLeave');
    await w.run(500);
    expect(await ladder()).toMatchObject({ wins: 0, losses: 0 });
    w.dispose();
  });

  it('nothing is taken for leaving before the opponent has started', async () => {
    const { w, a } = await fighting(true);
    await w.run(2000);
    expect(a.arena?.session.stats.packetsReceived).toBe(0);
    a.click('quickLeave');
    await settle();
    expect(await ladder()).toMatchObject({ wins: 0, losses: 0 });
    w.dispose();
  });
});

describe('Online record: a fight the other side never started', () => {
  it('the no-winner timeout is not counted as a draw', async () => {
    const start = await seedAbove();
    const { w, a } = await fighting(true);
    await w.until('the start timeout', () => a.can('quickAgain'), 60_000);
    expect(a.arena?.session.forfeitReason).toBe('timeout');
    expect(a.arena?.session.stats.packetsReceived).toBe(0);
    expect(await ladder()).toEqual(start);
    w.dispose();
  });
});

describe('Online record: a decided fight', () => {
  it.each([
    { name: 'goes before the result screen', leaves: true },
    { name: 'watches to the result screen', leaves: false },
  ])('the first to see the result $name: it counts once for each player', async ({ leaves }) => {
    const start = await seedAbove();
    const { w, a, b } = await fighting();
    await w.until('the last tick, not yet confirmed', () => (b.arena?.session.simTick ?? 0) >= 1000, 40_000);
    b.hidden = true; // a slow moment, as in online-bad-link: the other side's result comes later
    await w.until('the first has the result', () => a.arena?.session.status === 'ended', 2000);
    if (leaves) a.click('quickLeave');
    else await w.until('the result screen', () => a.can('quickAgain'), 10_000);
    await settle(); // the two share a save here: one write lands before the other starts
    await w.run(500);
    b.hidden = false;
    await w.until('the other result', () => b.can('quickAgain'), 10_000);
    const once = recordMatch(start, SEASON, RATING_START, 'draw');
    expect((await ladder()).rating).toBe(recordMatch(once, SEASON, RATING_START, 'draw').rating);
    w.dispose();
  });
});
