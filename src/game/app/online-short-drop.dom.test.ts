// @vitest-environment happy-dom
import { hash } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { replayLog } from './online-new-moves-kit';
import { CONNECTION_LOST_TEXT, endText, OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';

/**
 * A dropped socket with the page still open (online-short-drop-recovers-1227). The relay holds a dropped player's place for 10 s,
 * so a link back inside that window has to carry on with the fight, both games in agreement, at either end of the retry jitter.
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

/** Both in a running match, three seconds in. `random` is the retry jitter draw; `tries` gets each ticket request of the first player. */
async function fighting(random: number): Promise<{ net: LinkNet; w: OnlineWorld; a: Player; b: Player; tries: number[] }> {
  const net = new LinkNet(51, { latencyMs: 50, jitterMs: 20, loss: 0 });
  const tries: number[] = [];
  const depsFor = net.depsFor.bind(net);
  let joined = 0;
  vi.spyOn(net, 'depsFor').mockImplementation((p) => {
    const d = depsFor(p);
    const first = joined++ === 0;
    return {
      ...d,
      random: () => random,
      fetch: (u, i) => { if (first && u.endsWith('/ticket')) tries.push(net.h.clock.ms); return d.fetch(u, i); },
    };
  });
  const w = new OnlineWorld(net);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.keys = (_m, stamp) => (stamp % 48 < 12 ? ['ArrowRight'] : stamp % 48 === 24 ? ['Digit1'] : []);
  b.keys = (_m, stamp) => (stamp % 40 < 12 ? ['ArrowLeft'] : stamp % 40 === 20 ? ['Digit2'] : []);
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
  await w.run(3000);
  tries.length = 0;
  return { net, w, a, b, tries };
}

const DROPS = [2000, 5000, 8000, 9500].flatMap((ms) => [0, 0.999].flatMap((random) => ([0, 1] as const).map((side) => ({ ms, random, side }))));

describe('Online: a short drop', () => {
  it.each(DROPS)('player $side gone for $ms ms (jitter $random): the fight goes on and both games agree', async ({ ms, random, side }) => {
    const { w, a, b } = await fighting(random);
    const before = a.arena?.session.simTick ?? 0;
    w.players[side].link.cut(ms);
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
