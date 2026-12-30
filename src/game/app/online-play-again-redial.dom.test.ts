// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { RESULT_DISAGREE_TEXT, resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));
beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=1000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => { vi.useRealTimers(); window.history.replaceState(null, '', '/'); });

/**
 * Play again while the service still holds the finished match, because the other side's result is not in (their tab is in the
 * background): the player gets a search, not "busy"; also when pressed while the result screen's link is redialling.
 */
it.each([
  { name: "the opponent's tab is in the background", late: true, cut: 0 },
  { name: 'their tab is in the background and our link is redialling', late: true, cut: 3000 },
  { name: 'both results are in and our link is redialling', late: false, cut: 3000 },
])('Play again searches: $name', async ({ late, cut }) => {
  const w = new OnlineWorld(new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 }));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('pick', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  await w.until('arena', () => !!a.arena && !!b.arena, 5000);
  await w.until('end', () => (b.arena?.session.simTick ?? 0) >= 1000, 40_000);
  b.hidden = late;
  await w.until('result', () => a.can('quickAgain'), 10_000);
  await w.run(1000);
  if (cut > 0) {
    a.link.cut(cut);
    await w.run(500);
  }
  a.click('quickAgain');
  await w.run(20_000);
  // The service counts the wait only for a player it has in its queue.
  expect(a.text).toMatch(/Looking for an opponent\.\.\. 0:(0[1-9]|[1-5]\d)/);
  if (late) {
    // Coming back, the other player still gets the plain result, and the two can meet again.
    b.hidden = false;
    await w.until('their result screen', () => b.can('quickAgain'), 10_000);
    await w.run(1000);
    expect(b.said).not.toContain(RESULT_DISAGREE_TEXT);
    b.click('quickAgain');
    await w.until('the next pick screen', () => a.can('quickReady') && b.can('quickReady'), 30_000);
  }
  w.dispose();
});
