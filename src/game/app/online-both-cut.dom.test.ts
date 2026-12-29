// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveStore } from '../platform/storage/create-save-store';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { WALL } from './online-quick-kit';
import { FREEZE_TEXT, OPPONENT_AWAY_TEXT, resetRestMemory, WAITING_PICK_TEXT } from './online-quick-model';

/**
 * Both links drop mid-fight and overlap (online-peer-back-unheard-1229). The service tells the player who is still cut that the
 * other came back on a socket that is gone, and says nothing about it after the rejoin: the fight itself has to show it.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=3000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

async function picking(): Promise<OnlineWorld> {
  const net = new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 }, { chat: true });
  const w = new OnlineWorld(net);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  return w;
}

async function fighting(): Promise<OnlineWorld> {
  const w = await picking();
  const [a, b] = w.players;
  a.click('quickReady');
  b.click('quickReady');
  await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
  await w.run(3000);
  return w;
}

describe('Online: the opponent came back while our own link was down', () => {
  it('a later standstill says it is waiting for the connection', async () => {
    const w = await fighting();
    const [a, b] = w.players;
    b.link.cut(2000);
    await w.run(500);
    expect(a.text).toBe(OPPONENT_AWAY_TEXT);
    a.link.cut(2500);
    await w.run(6000);
    const tick = a.arena?.session.simTick ?? 0;
    await w.run(1000);
    expect(a.arena?.session.simTick).toBeGreaterThan(tick); // both are back and the fight runs
    b.link.cut(4000, false); // the service does not notice this one: nobody is told why the fight stands still
    await w.run(2500);
    expect(a.text).toBe(FREEZE_TEXT);
    w.dispose();
  });

  it('an opponent still away after our rejoin is still named', async () => {
    const w = await fighting();
    const [a, b] = w.players;
    b.link.cut(8000);
    await w.run(500);
    a.link.cut(500);
    await w.run(3000);
    expect(a.text).toBe(OPPONENT_AWAY_TEXT);
    w.dispose();
  });
});

/** B's link drops, then ours while theirs comes back. */
async function overlap(w: OnlineWorld): Promise<void> {
  const [a, b] = w.players;
  b.link.cut(2000);
  await w.run(500);
  expect(a.text).toBe(OPPONENT_AWAY_TEXT);
  a.link.cut(2500);
  await w.run(6000);
}

const chatBox = (p: Player): HTMLInputElement | null => p.node.querySelector<HTMLInputElement>('#chatInput');

/** Lets the save store's IndexedDB requests finish (they run on real macrotasks, not on the faked timers). */
async function losses(): Promise<number> {
  const { setImmediate } = globalThis as unknown as { setImmediate: (fn: (v: unknown) => void) => void };
  for (let i = 0; i < 40; i++) await new Promise((r) => { setImmediate(r); });
  const r = await createSaveStore(() => WALL).load();
  if (!r.ok) throw new Error(r.error.kind);
  return r.value.ladder.losses;
}

describe('Online: what else the overlap touched', () => {
  beforeEach(async () => { await createSaveStore(() => WALL).clear(); });

  it('on the hero pick, Ready is answered and chat is open', async () => {
    const w = await picking();
    const [a] = w.players;
    await overlap(w);
    expect(chatBox(a)?.disabled).toBe(false);
    a.click('quickReady');
    await w.run(100);
    expect(a.text).toBe(WAITING_PICK_TEXT);
    w.dispose();
  });

  it('in the fight, chat is open again', async () => {
    const w = await fighting();
    await overlap(w);
    expect(chatBox(w.players[0])?.disabled).toBe(false);
    w.dispose();
  });

  it('leaving the fight afterwards records the loss', async () => {
    const w = await fighting();
    await overlap(w);
    w.players[0].click('quickLeave');
    await w.run(1000);
    expect(await losses()).toBe(1);
    w.dispose();
  });
});
