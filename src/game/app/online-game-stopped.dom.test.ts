// @vitest-environment happy-dom
// An Online fight whose game the guard closes (a frame throws, a fighter's picture is missing): the Online screen hears it
// and leaves. The opponent is told once and at once, nothing late replaces the error words, and the fight counts once.
// Real `guardGame`, real Online screens and relay rules.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodePacket, PacketFlag } from '@core/index';
import { LinkNet } from '../../testing/net/online-link-net';
import { guardGame, STOPPED_TITLE, type GameGuard, type GuardedGame } from '../boot/game-guard';
import { OnlineClient } from '../net/ws/online-client';
import { WebSocketTransport } from '../net/ws/transport';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import type * as Ladder from './online-ladder';
import { netStatusText, resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown; results: { side: number; winner: number | null }[] } => ({ make: () => undefined, results: [] }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));
vi.mock('./online-ladder', async (real) => {
  const actual = await real<typeof Ladder>();
  const createLadderRecorder: typeof actual.createLadderRecorder = (store, wallNow) => {
    const record = actual.createLadderRecorder(store, wallNow);
    const seen = new Set<unknown>();
    return (match, side, winner) => {
      if (!seen.has(match)) { seen.add(match); h$.results.push({ side, winner }); }
      return record(match, side, winner);
    };
  };
  return { ...actual, createLadderRecorder };
});

/** Far less than the 5 s an opponent waits for a fight that fell silent. */
const TOLD_WITHIN_MS = 2000;
const LEFT_TEXT = netStatusText('forfeit', 'remote-conceded') ?? '';

let leaves = 0;
let closed = 0;

beforeEach(() => {
  resetRestMemory();
  h$.results.length = 0;
  leaves = 0;
  closed = 0;
  window.history.replaceState(null, '', '/');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own `this` below
  const send = WebSocketTransport.prototype.send;
  vi.spyOn(WebSocketTransport.prototype, 'send').mockImplementation(function (this: WebSocketTransport, packet: Uint8Array) {
    if (((decodePacket(packet)?.flags ?? 0) & PacketFlag.forfeit) !== 0) leaves++;
    send.call(this, packet);
  });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own `this` below
  const close = OnlineClient.prototype.close;
  vi.spyOn(OnlineClient.prototype, 'close').mockImplementation(function (this: OnlineClient) {
    closed++;
    close.call(this);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

interface Fight {
  readonly w: OnlineWorld;
  readonly guards: GameGuard[];
  /** Set to make that player's next frame throw. */
  readonly broken: boolean[];
  readonly sides: (0 | 1)[];
}

/** Two players paired and both ready, each arena inside a real guard. */
async function fight(broken: boolean[] = [false, false]): Promise<Fight> {
  const w = new OnlineWorld(new LinkNet(7, { latencyMs: 30, jitterMs: 0, loss: 0 }));
  const guards: GameGuard[] = [];
  const sides: (0 | 1)[] = [];
  h$.make = (host, launch) => {
    const l = launch as ArenaLaunch;
    const who = w.players.findIndex((p) => p.node.contains(host));
    const arena = w.createGame(host, l);
    sides[who] = l.net?.side ?? 0;
    const frame = arena.frame.bind(arena);
    const listeners = new Map<string, (() => void)[]>();
    const events = {
      once: (e: string, fn: () => void): void => { listeners.set(e, [...(listeners.get(e) ?? []), fn]); },
      emit: (e: string): void => {
        const now = listeners.get(e) ?? [];
        listeners.delete(e);
        for (const fn of now) fn();
      },
    };
    const game: GuardedGame = {
      canvas: null,
      events,
      loop: { stop: () => undefined },
      step: () => {
        if (broken[who] === true) throw new Error('a view fault');
        frame();
      },
      destroy: () => {
        arena.destroy();
        queueMicrotask(() => { events.emit('destroy'); });
      },
    };
    guards[who] = guardGame(game, host, { online: true, loading: false });
    arena.frame = () => { game.step(0, 20); };
    return game;
  };
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  return { w, guards, broken, sides };
}

/** The page of a player whose game stopped: the guard's words and way back, and nothing of the fight around them. */
function expectStopped(node: HTMLElement): void {
  const screen = node.querySelector('.onlineQuick');
  expect(screen?.children).toHaveLength(1);
  expect(screen?.querySelector('[role="alert"] h1')?.textContent).toBe(STOPPED_TITLE);
  expect(screen?.querySelector('a[href="#main"]')).not.toBeNull();
  expect(node.querySelector('#game')).toBeNull();
  expect(node.querySelector('.onlineLive')).toBeNull();
}

describe('Online: the guard closes the game', () => {
  it.each([0, 1] as const)('mid fight, player %i: the opponent is told once, at once, and each side records one result', async (who) => {
    const { w, broken, sides } = await fight();
    const me = w.players[who];
    const other = w.players[who === 0 ? 1 : 0];
    await w.until('the fight', () => (me.arena?.session.simTick ?? 0) > 60 && (other.arena?.session.simTick ?? 0) > 60, 10_000);
    broken[who] = true;
    await w.until('the opponent hears', () => other.can('quickAgain'), TOLD_WITHIN_MS);
    expect(other.text).toBe(LEFT_TEXT);
    expectStopped(me.node);
    expect(closed).toBe(1);
    const words = me.node.textContent;
    await w.run(3000);
    expect(me.node.textContent).toBe(words);
    const mine = sides[who] ?? 0;
    const theirs = mine === 0 ? 1 : 0;
    const results = [{ side: mine, winner: theirs }, { side: theirs, winner: theirs }];
    expect(h$.results).toEqual(results);
    w.reload(who); // Back: the screen is left
    await w.run(500);
    expect(leaves).toBe(1);
    expect(h$.results).toEqual(results);
    w.dispose();
  });

  it.each(['a first frame that throws', 'a fighter picture missing'])('before the fight is up (%s): the opponent is told, and only they record it', async (how) => {
    const first = how === 'a first frame that throws';
    const { w, guards, sides } = await fight([first, false]);
    const [me, other] = w.players;
    if (!first) {
      me.hidden = true; // still loading: no frame, so no session status
      await w.until('both arenas', () => me.arenas.length === 1 && other.arenas.length === 1, 5000);
      guards[0]?.end('A fighter is missing', 'Reload the page.');
    }
    await w.until('the opponent hears', () => other.can('quickAgain'), TOLD_WITHIN_MS);
    expect(other.text).toBe(LEFT_TEXT);
    expect(me.node.querySelector('[role="alert"]')).not.toBeNull();
    expect(closed).toBe(1);
    await w.run(1000);
    expect(leaves).toBe(1);
    expect(h$.results).toEqual([{ side: sides[1], winner: sides[1] }]);
    w.dispose();
  });

  it('after the match is decided: no leave is sent and neither result changes', async () => {
    window.history.replaceState(null, '', '/?matchticks=100');
    const { w, broken } = await fight();
    const [me, other] = w.players;
    await w.until('both results', () => me.can('quickAgain') && other.can('quickAgain'), 10_000);
    const shown = other.text;
    const results = [...h$.results];
    expect(results).toHaveLength(2);
    broken[0] = true;
    await w.run(2000);
    expectStopped(me.node);
    expect(closed).toBe(1);
    expect(leaves).toBe(0);
    expect(other.text).toBe(shown);
    expect(h$.results).toEqual(results);
    w.dispose();
  });
});
