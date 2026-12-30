// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import { createSaveStore } from '../platform/storage/create-save-store';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld } from './online-links-kit';
import { WALL } from './online-quick-kit';
import { LEFT_PAGE_TEXT, resetRestMemory } from './online-quick-model';

/** Back after leaving the site: the browser may show the same page again from its cache, sockets closed (`pagehide`). */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

const worlds: OnlineWorld[] = [];
beforeEach(async () => {
  await createSaveStore(() => WALL).clear();
  window.localStorage.clear();
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=1000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  for (const w of worlds.splice(0)) w.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** Two screens; `away` sends the first player's page into the cache and brings it back. */
function world() {
  const hide: (() => void)[] = [];
  const show: ((e: { persisted: boolean }) => void)[] = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, o) => {
    if (type === 'pagehide') hide.push(fn as () => void);
    if (type === 'pageshow') show.push(fn as unknown as (e: { persisted: boolean }) => void);
    add(type, fn, o);
  });
  const w = new OnlineWorld(new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 }));
  worlds.push(w);
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  const away = async (): Promise<void> => {
    hide[0]?.();
    await w.run(500);
    show[0]?.({ persisted: true });
    await w.run(1000);
  };
  const paired = async (): Promise<void> => {
    a.click('quickFind');
    await w.run(200);
    b.click('quickFind');
    await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  };
  return { w, a, b, away, paired };
}

describe('Online: the page is shown again from the browser cache', () => {
  it('while looking for an opponent: the screen starts afresh and a new search works', async () => {
    const { w, a, b, away } = world();
    a.click('quickFind');
    await w.run(500);
    await away();
    expect(a.can('quickFind')).toBe(true);
    a.click('quickFind');
    b.click('quickFind');
    await w.until('a pairing', () => a.can('quickReady') && b.can('quickReady'), 5000);
  });

  it('on the hero pick: no dead pick screen is left', async () => {
    const { a, away, paired } = world();
    await paired();
    await away();
    expect(a.can('quickReady')).toBe(false);
    expect(a.can('quickFind')).toBe(true);
  });

  it('mid-fight: says the fight was left, keeps no frozen arena, and a new search works', async () => {
    const { w, a, b, away, paired } = world();
    await paired();
    a.click('quickReady');
    b.click('quickReady');
    await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
    await w.run(3000);
    await away();
    expect(a.arena).toBeUndefined();
    expect(a.text).toBe(LEFT_PAGE_TEXT);
    a.click('quickFind');
    await w.run(1000);
    expect(a.text).toContain('Looking for');
  });

  it('on the result screen: the next search does not use the closed socket', async () => {
    const { w, a, b, away, paired } = world();
    await paired();
    a.click('quickReady');
    b.click('quickReady');
    await w.until('the end', () => a.can('quickAgain') && b.can('quickAgain'), 60_000);
    await away();
    a.click(a.can('quickAgain') ? 'quickAgain' : 'quickFind');
    b.click('quickAgain');
    await w.until('a new pairing', () => a.can('quickReady') && b.can('quickReady'), 20_000);
  });
});
