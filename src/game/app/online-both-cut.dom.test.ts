// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { FREEZE_TEXT, OPPONENT_AWAY_TEXT, resetRestMemory } from './online-quick-model';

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

async function fighting(): Promise<OnlineWorld> {
  const net = new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 });
  const w = new OnlineWorld(net);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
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
