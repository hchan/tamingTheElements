// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodePacket, PacketFlag } from '../../core';
import { LinkNet } from '../../testing/net/online-link-net';
import { decodeFrame } from '../net/ws/wire';
import { createSaveStore } from '../platform/storage/create-save-store';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { CHECKING_TEXT, netStatusText, OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';
import { WALL } from './online-quick-kit';

/**
 * A player leaves a running fight and relay frames are lost on the way (objectives-and-leaving-say-what-happened-1228). Two
 * real Online screens, the real relay rules, the real save store (the two players share it here, so a fight one left is one
 * loss and one win). The leaver's chosen concede frames are dropped on their way to the relay, deterministically.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

globalThis.indexedDB = new IDBFactory();

const LEFT = netStatusText('forfeit', 'remote-conceded') ?? '';
const saves = () => createSaveStore(() => WALL);

beforeEach(async () => {
  await saves().clear();
  window.localStorage.clear();
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=1000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
const worlds: OnlineWorld[] = [];
afterEach(async () => {
  for (const w of worlds.splice(0)) w.dispose(); // also after a failure: a screen left behind would go on writing the record
  await settle(); // what a disposed screen still writes must land before the next case clears the record
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** Lets the save store's IndexedDB requests finish (they run on real macrotasks, not on the faked timers). */
async function settle(): Promise<void> {
  const { setImmediate } = globalThis as unknown as { setImmediate: (fn: (v: unknown) => void) => void };
  for (let i = 0; i < 40; i++) await new Promise((r) => { setImmediate(r); });
}

async function record(): Promise<{ wins: number; losses: number }> {
  await settle();
  const r = await saves().load();
  if (!r.ok) throw new Error(r.error.kind);
  return { wins: r.value.ladder.wins, losses: r.value.ladder.losses };
}

type Concede = 'batch' | 'pause';

/** Which of the two ways of saying "I leave" this client frame is, if any. */
function concedeFrame(bytes: Uint8Array): Concede | undefined {
  const f = decodeFrame(bytes);
  const flags = f?.t === 'batch' ? decodePacket(f.packet)?.flags : f?.t === 'pause' ? f.flags : undefined;
  return flags !== undefined && (flags & PacketFlag.forfeit) !== 0 ? (f?.t as Concede) : undefined;
}

interface Fight {
  readonly net: LinkNet;
  readonly w: OnlineWorld;
  readonly a: Player;
  readonly b: Player;
  readonly pageHide: (() => void)[];
  /** The concede frames that never reached the relay. */
  readonly lost: Concede[];
}

/** Both have pressed Ready and nothing more has run; from now on the relay never gets the concede frames named in `lose`. */
async function readying(lose: readonly Concede[]): Promise<Fight> {
  const pageHide: (() => void)[] = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, o) => {
    if (type === 'pagehide') pageHide.push(fn as () => void);
    add(type, fn, o);
  });
  const net = new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 });
  const lost: Concede[] = [];
  const up = net.h.svc.onFrame.bind(net.h.svc);
  net.h.svc.onFrame = (ws, b) => {
    const kind = concedeFrame(b);
    if (kind !== undefined && lose.includes(kind)) lost.push(kind);
    else up(ws, b);
  };
  const w = new OnlineWorld(net);
  worlds.push(w);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  return { net, w, a, b, pageHide, lost };
}

/** Both in a running match. */
async function fighting(lose: readonly Concede[]): Promise<Fight> {
  const t = await readying(lose);
  await t.w.until('the arena', () => !!t.a.arena && !!t.b.arena, 5000);
  await t.w.run(3000);
  return t;
}

const WAYS = [
  { name: 'presses Leave', leave: (t: Fight) => { t.a.click('quickLeave'); } },
  { name: 'closes or reloads the page', leave: (t: Fight) => { t.pageHide[0]?.(); t.a.arena?.destroy(); } },
];

describe('Online: a player leaves mid-fight and a frame is lost', () => {
  it.each(WAYS)('$name, the concede packet lost: the other still reads that a player left, and wins', async ({ leave }) => {
    const t = await fighting(['batch']);
    leave(t);
    await t.w.run(1000);
    expect(t.lost).toContain('batch');
    expect(t.b.text).toBe(LEFT);
    expect(await record()).toMatchObject({ wins: 1 });
    await t.w.run(30_000); // the relay's "gone" changes nothing, and counts nothing twice
    expect(t.b.text).toBe(LEFT);
    expect(await record()).toMatchObject({ wins: 1 });
  });

  it.each([{ lose: [] }, { lose: ['batch'] }, { lose: ['pause'] }] as const)(
    'read only after the relay gave the leaver up (tab in the background), lost: $lose',
    async ({ lose }) => {
      const t = await fighting(lose);
      t.w.setHidden(1, true);
      await t.w.run(500);
      t.a.click('quickLeave');
      await t.w.run(20_000); // past the relay's grace: its "gone" arrives while nothing of the fight has run here
      t.w.setHidden(1, false);
      await t.w.run(1000);
      expect(t.b.text).toBe(LEFT);
      expect(t.b.can('quickAgain')).toBe(true);
      expect(await record()).toEqual({ wins: 1, losses: 1 });
      t.b.click('quickAgain');
      await t.w.run(2000);
      expect(t.b.text).toContain('Looking for an opponent');
    },
  );

  it('every word of the leaving lost: it is a dropped connection to the other, who is given no win', async () => {
    const t = await fighting(['batch', 'pause']);
    t.a.click('quickLeave');
    await t.w.run(30_000);
    expect(t.lost).toEqual(['batch', 'pause']);
    expect(t.b.text).toBe(OPPONENT_LEFT_TEXT);
    expect(await record()).toEqual({ wins: 0, losses: 1 });
  });

  it('leaves while still checking, the other already in the arena: no fight was played, so no win and no loss', async () => {
    const t = await readying([]);
    await t.w.until('their arena', () => !!t.b.arena, 5000);
    expect([t.a.arena, t.a.text]).toEqual([undefined, CHECKING_TEXT]);
    t.a.click('quickLeave');
    await t.w.run(30_000);
    expect(t.b.said).not.toContain(LEFT);
    expect(t.b.text).toBe(OPPONENT_LEFT_TEXT);
    expect(await record()).toEqual({ wins: 0, losses: 0 });
  });

  it.each(WAYS)('$name while still checking, the other already in the arena: they are told at once, not of a dropped connection', async ({ leave }) => {
    const t = await readying([]);
    await t.w.until('their arena', () => !!t.b.arena, 5000);
    expect([t.a.arena, t.a.text]).toEqual([undefined, CHECKING_TEXT]);
    leave(t);
    await t.w.run(1000);
    expect(t.b.said).not.toContain(OPPONENT_AWAY_TEXT);
    expect(t.b.text).toBe(OPPONENT_LEFT_TEXT);
    expect([t.b.arena, t.b.can('quickAgain')]).toEqual([undefined, true]);
    await t.w.run(1000);
    t.b.click('quickAgain'); // at once, while the service still holds the old match
    await t.w.run(2000);
    expect(t.b.text).toContain('Looking for an opponent');
    expect(await record()).toEqual({ wins: 0, losses: 0 });
  });

  it('the one who stays was the one cut off: no win for them', async () => {
    const t = await fighting([]);
    t.b.link.cut(30_000);
    await t.w.run(1500);
    t.a.click('quickLeave');
    await t.w.run(30_000);
    expect(t.b.said).not.toContain(LEFT);
    expect(await record()).toEqual({ wins: 0, losses: 0 });
  });
});
