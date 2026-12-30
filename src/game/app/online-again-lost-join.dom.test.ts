// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

beforeEach(() => {
  resetRestMemory();
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** The opponent drops for good on the hero pick; Play again is pressed and the link drops around the time the search is sent. */
describe('Online: Play again whose search is lost with the link', () => {
  it.each([0, 1000])('searches again, not the old match (link cut %i ms after the press)', async (after) => {
    const w = new OnlineWorld(new LinkNet(1, { latencyMs: 2000, jitterMs: 0, loss: 0 }, { rematch: true }));
    h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
    const [a, b] = w.players;
    a.click('quickFind');
    await w.run(6000);
    b.click('quickFind');
    await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 30_000);
    b.link.cut(60_000);
    await w.until('the opponent left', () => a.text === OPPONENT_LEFT_TEXT, 40_000);
    a.click('quickAgain');
    await w.run(after);
    a.link.cut(1500);
    await w.run(30_000);
    expect(a.can('quickReady')).toBe(false);
    expect(a.text).toContain('Looking for an opponent');
    // The search is really on: the next player to look is paired with this one.
    await w.run(30_000);
    w.reload(1);
    b.click('quickFind');
    await w.until('a new match', () => a.can('quickReady') && b.can('quickReady'), 40_000);
    w.dispose();
  });
});
