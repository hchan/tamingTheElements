// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { ONLINE_LINE_MAX, PICK_SILENT_TEXT, resetRestMemory } from './online-quick-model';

/** The pick screen has no end of its own (online-menu-small-gaps-1227): a silent opponent must not leave the other waiting for good. */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

beforeEach(() => {
  resetRestMemory();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Both paired; the first player has pressed Ready and waits. */
async function waiting(seed: number) {
  const w = new OnlineWorld(new LinkNet(seed, { latencyMs: 40, jitterMs: 10, loss: 0 }));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  return { w, a, b };
}

describe('Online: an opponent who goes silent on the pick screen', () => {
  it('after a wait, says they may have gone and offers a new search', async () => {
    const { w, a, b } = await waiting(41);
    b.link.cut(600_000, false); // half open: the relay never sees the socket close
    await w.run(30_000);
    expect(a.can('quickNewOpponent')).toBe(false);
    await w.run(31_000);
    expect(a.text).toBe(PICK_SILENT_TEXT);
    expect(a.text.length).toBeLessThanOrEqual(ONLINE_LINE_MAX);
    expect(a.can('quickNewOpponent')).toBe(true);
    a.click('quickNewOpponent');
    await w.run(500);
    expect(a.text).toContain('Looking for an opponent');
    expect(a.can('quickNewOpponent')).toBe(false);
    w.dispose();
  });

  it('does not end the match: a slow opponent who then chooses still plays', async () => {
    const { w, a, b } = await waiting(42);
    await w.run(90_000);
    expect(a.can('quickNewOpponent')).toBe(true);
    b.click('quickReady');
    await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
    expect(a.can('quickNewOpponent')).toBe(false);
    w.dispose();
  });
});
