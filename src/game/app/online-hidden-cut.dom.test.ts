// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { CONNECTION_LOST_TEXT, resetRestMemory } from './online-quick-model';

/**
 * A tab goes to the background while one link is cut (online-hidden-while-cut-1230): the "I am hidden" word is lost with the
 * link, so it has to be said again when the two are back, or the visible player's fight ends as a lost connection.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=2000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

async function fighting(seed: number): Promise<OnlineWorld> {
  const w = new OnlineWorld(new LinkNet(seed, { latencyMs: 40, jitterMs: 10, loss: 0 }));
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

const CASES = [
  { name: 'the hidden player’s own link is cut as they look away', cut: 1, ms: 3000, sees: true },
  { name: 'the other player’s link is cut as the tab is hidden', cut: 0, ms: 3000, sees: true },
  { name: 'own link, a long cut within the rejoin window', cut: 1, ms: 7000, sees: true },
  { name: 'the other player’s link dies for a moment without the relay knowing', cut: 0, ms: 600, sees: false },
] as const;

describe('Online: a tab hidden while a link is cut', () => {
  it.each(CASES)('$name: the fight still waits for them', async ({ cut, ms, sees }) => {
    const w = await fighting(51);
    const [a, b] = w.players;
    w.players[cut].link.cut(ms, sees);
    await w.run(200);
    w.setHidden(1, true);
    await w.run(22_000);
    expect(a.said).not.toContain(CONNECTION_LOST_TEXT);
    expect(a.arena?.session.status).toBe('remote-paused');
    w.setHidden(1, false);
    await w.until('the end', () => a.can('quickAgain') && b.can('quickAgain'), 60_000);
    expect([a.arenas[0]?.session.status, b.arenas[0]?.session.status]).toEqual(['ended', 'ended']);
    w.dispose();
  });

  it('saying it again does not make the wait endless', async () => {
    const w = await fighting(51);
    w.setHidden(1, true);
    await w.run(45_000);
    expect(w.players[0].said).toContain(CONNECTION_LOST_TEXT);
    w.dispose();
  });
});
