// @vitest-environment happy-dom
import { hash } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import { HTTP_TIMEOUT_MS, MATCH_ATTEMPT_MS } from '../net/ws/attempt-limit';
import { HELLO_TIMEOUT_MS } from '../net/ws/online-client-handshake';
import { friendlyMessage } from '../net/ws/online-client';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { replayLog } from './online-new-moves-kit';
import { CONNECTION_LOST_TEXT, endText, OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';

/**
 * A dropped socket with the page still open (online-short-drop-recovers-1227). The relay holds a dropped player's place for 10 s,
 * so a link back inside that window has to carry on with the fight, both games in agreement, at either end of the retry jitter.
 * A try that hangs instead of failing must not use that window up (online-stalled-try-moves-on-1227).
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

const TICKS = 1500;
const MATCH_LOST = 'Reconnected, but the match could not be resumed';

beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', `?matchticks=${String(TICKS)}`);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** Which step of the first player's next tries gets no answer. */
type Step = 'ticket' | 'socket' | 'welcome';
interface Fault {
  step: Step | undefined;
  left: number;
  /** Delivers, late, the HELLOs that were held back. */
  readonly held: (() => void)[];
}

function stalls(fault: Fault, step: Step): boolean {
  if (fault.step !== step || fault.left === 0) return false;
  fault.left--;
  return true;
}

/**
 * Two screens on the relay rules, not yet searching. `random` is the retry jitter draw; `tries` gets each ticket request of the first
 * player. Only one player dials at a time wherever `fault` is set, so a hung socket or HELLO is that player's.
 */
function screens(random: number): { net: LinkNet; w: OnlineWorld; a: Player; b: Player; tries: number[]; fault: Fault } {
  const net = new LinkNet(51, { latencyMs: 50, jitterMs: 20, loss: 0 });
  const tries: number[] = [];
  const fault: Fault = { step: undefined, left: 0, held: [] };
  const accept = net.h.svc.accept.bind(net.h.svc);
  net.h.svc.accept = (ws) => { if (!stalls(fault, 'socket')) accept(ws); };
  const onFrame = net.h.svc.onFrame.bind(net.h.svc);
  net.h.svc.onFrame = (ws, bytes) => {
    if (bytes[0] === 0x01 && stalls(fault, 'welcome')) fault.held.push(() => { onFrame(ws, bytes); });
    else onFrame(ws, bytes);
  };
  const depsFor = net.depsFor.bind(net);
  let joined = 0;
  vi.spyOn(net, 'depsFor').mockImplementation((p) => {
    const d = depsFor(p);
    const first = joined++ === 0;
    return {
      ...d,
      random: () => random,
      fetch: (u, i) => {
        if (first && u.endsWith('/ticket')) {
          tries.push(net.h.clock.ms);
          if (stalls(fault, 'ticket')) return new Promise(() => undefined);
        }
        return d.fetch(u, i);
      },
    };
  });
  const w = new OnlineWorld(net);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.keys = (_m, stamp) => (stamp % 48 < 12 ? ['ArrowRight'] : stamp % 48 === 24 ? ['Digit1'] : []);
  b.keys = (_m, stamp) => (stamp % 40 < 12 ? ['ArrowLeft'] : stamp % 40 === 20 ? ['Digit2'] : []);
  return { net, w, a, b, tries, fault };
}

/** Both in a running match, three seconds in. */
async function fighting(random: number): Promise<ReturnType<typeof screens>> {
  const s = screens(random);
  const { w, a, b, tries } = s;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
  await w.run(3000);
  tries.length = 0;
  return s;
}

/** Runs the fight to its end: decided on both screens, one command log, and both games equal its replay. */
async function bothAgree(w: OnlineWorld, a: Player, b: Player, before: number): Promise<void> {
  await w.until('the end', () => a.can('quickAgain') && b.can('quickAgain'), 60_000);
  const [x, y] = [a.arenas[0], b.arenas[0]];
  if (!x?.end || !y?.end) throw new Error(`no result: "${a.text}" | "${b.text}"`);
  expect([x.session.status, y.session.status]).toEqual(['ended', 'ended']);
  expect([x.session.desync, y.session.desync]).toEqual([undefined, undefined]);
  expect(x.session.simTick).toBeGreaterThan(before + 500);
  const log = x.session.commandLog();
  expect(y.session.commandLog()).toEqual(log);
  expect(y.session.checkpoints()).toEqual(x.session.checkpoints());
  const truth = replayLog(x.setup, log);
  expect([hash(x.world.state), hash(y.world.state)]).toEqual([truth.hash, truth.hash]);
  expect(a.text).toBe(endText(x.end.winner, x.session.side, x.end.rounds));
  expect(b.text).toBe(endText(y.end.winner, y.session.side, y.end.rounds));
}

const DROPS = [2000, 5000, 8000, 9500].flatMap((ms) => [0, 0.999].flatMap((random) => ([0, 1] as const).map((side) => ({ ms, random, side }))));

describe('Online: a short drop', () => {
  it.each(DROPS)('player $side gone for $ms ms (jitter $random): the fight goes on and both games agree', async ({ ms, random, side }) => {
    const { w, a, b } = await fighting(random);
    const before = a.arena?.session.simTick ?? 0;
    w.players[side].link.cut(ms);
    await bothAgree(w, a, b, before);
    w.dispose();
  });

  it.each([11_000, 12_000])('gone for %i ms, past the grace: it ends in words on both screens, with a bounded number of tries', async (ms) => {
    const { w, a, b, tries, net } = await fighting(0);
    const at = net.h.clock.ms;
    a.link.cut(ms);
    await w.until('both screens', () => a.can('quickAgain') || a.can('quickRetry'), 30_000);
    await w.until('the other', () => b.can('quickAgain'), 30_000);
    expect([a.text.startsWith(MATCH_LOST), a.text === CONNECTION_LOST_TEXT]).toContain(true);
    expect(b.text).toBe(OPPONENT_LEFT_TEXT);
    const sent = [...new Set(tries.map((t) => t - at))];
    expect(sent.length).toBeLessThanOrEqual(6);
    w.dispose();
  });
});

describe('Online: a try that hangs', () => {
  it.each(['ticket', 'socket', 'welcome'] as const)('%s hangs after a drop: the next try is in time, the fight goes on and both games agree', async (step) => {
    const { w, a, b, fault } = await fighting(0);
    const before = a.arena?.session.simTick ?? 0;
    fault.step = step;
    fault.left = 1;
    a.link.cut(0);
    await bothAgree(w, a, b, before);
    expect(fault.left).toBe(0);
    w.dispose();
  });

  it('the service gets the abandoned HELLO late and hands it the place: the player takes it back and the games still agree', async () => {
    const { w, a, b, fault, tries } = await fighting(0);
    const before = a.arena?.session.simTick ?? 0;
    fault.step = 'welcome';
    fault.left = 1;
    a.link.cut(0);
    await w.run(MATCH_ATTEMPT_MS + 2000);
    const dialled = tries.length;
    expect(fault.held.length).toBe(1);
    fault.held[0]?.(); // The relay now sees an older HELLO of this session after the newer one, and closes the newer socket.
    await w.run(2000);
    expect(tries.length).toBeGreaterThan(dialled);
    await bothAgree(w, a, b, before);
    w.dispose();
  });

  it.each(['ticket', 'socket', 'welcome'] as const)('Find match, %s hangs: the screen says the service was not reached, and Retry then works', async (step) => {
    const { w, a, b, fault } = screens(0);
    fault.step = step;
    fault.left = step === 'ticket' ? 1 : 2; // A socket is tried twice on a first connection.
    a.click('quickFind');
    await w.until('the failure', () => a.can('quickRetry'), Math.max(HTTP_TIMEOUT_MS, 2 * HELLO_TIMEOUT_MS) + 1000);
    expect(a.text).toBe(friendlyMessage({ kind: 'network' }));
    a.click('quickRetry');
    await w.run(500);
    b.click('quickFind');
    await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
    w.dispose();
  });
});
