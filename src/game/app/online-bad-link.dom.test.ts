// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet, type NetPlayer } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { CONNECTION_LOST_TEXT, FREEZE_TEXT, netStatusText, OPPONENT_AWAY_TEXT, resetRestMemory, RESULT_DISAGREE_TEXT } from './online-quick-model';

/**
 * What a player is told on a bad connection (online-bad-connection-1227). Two real Online screens play through the real relay
 * rules. A player who leaves mid-fight on purpose is not a dropped connection: the relay's "gone" notice can take a minute in
 * the real service, so the one who stays has to hear it from the leaver. A fight that stands still says why.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

const LEFT = netStatusText('forfeit', 'remote-conceded') ?? '';

beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', '?matchticks=1000');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** Both in a running match; `pageHide[0]` is the first player's own page-close listener (the two screens share one window here). */
async function fighting(): Promise<{ net: LinkNet; w: OnlineWorld; a: Player; b: Player; pageHide: (() => void)[] }> {
  const pageHide: (() => void)[] = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, o) => {
    if (type === 'pagehide') pageHide.push(fn as () => void);
    add(type, fn, o);
  });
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
  return { net, w, a, b, pageHide };
}

const WAYS = [
  { name: 'presses Leave', leave: (a: Player) => { a.click('quickLeave'); } },
  { name: 'closes or reloads the page', leave: (a: Player, pageHide: (() => void)[]) => { pageHide[0]?.(); a.arena?.destroy(); } },
];

describe('Online: a player leaves mid-fight', () => {
  it.each(WAYS)('$name: the other is told at once that a player left, and can play again', async ({ leave }) => {
    const { w, a, b, pageHide } = await fighting();
    await w.run(3000);
    leave(a, pageHide);
    await w.run(1000);
    expect(b.text).toBe(LEFT);
    expect(b.can('quickAgain')).toBe(true);
    expect(b.can('quickBack')).toBe(true);
    await w.run(20_000);
    expect(b.text).toBe(LEFT); // the relay's later notices change nothing
    expect(b.said).not.toContain(RESULT_DISAGREE_TEXT);
    b.click('quickAgain');
    await w.run(2000);
    expect(b.text).toContain('Looking for an opponent');
    expect(b.can('quickCancel')).toBe(true);
    w.dispose();
  });

  it('leaving once the fight is decided does not turn the result into a leaver', async () => {
    const { w, a, b } = await fighting();
    await w.until('the last tick, not yet confirmed', () => (b.arena?.session.simTick ?? 0) >= 1000, 40_000);
    b.hidden = true; // a slow moment: no frames, so the last inputs wait and are read together with whatever follows them
    await w.until('the leaver has the result', () => a.arena?.session.status === 'ended', 2000);
    expect(b.arena?.session.status).not.toBe('ended');
    a.click('quickLeave');
    await w.run(500);
    b.hidden = false;
    await w.until('the result', () => b.can('quickAgain'), 10_000);
    expect(b.text).toContain('The match was a draw.');
    expect(b.said).not.toContain(LEFT);
    w.dispose();
  });
});

describe('Online: a fight that stands still', () => {
  it('says so after a second, and stops saying it once the fight moves', async () => {
    const { w, a, b, net } = await fighting();
    await w.run(3000);
    const panelOpen = (): boolean[] => [a, b].map((p) => !!p.node.querySelector('.panelOpen'));
    (b.link as NetPlayer).stallUntil = net.h.clock.ms + 3000; // nothing arrives or leaves, and nobody is told why
    await w.run(700);
    expect([a.text, b.text]).toEqual(['', '']); // a short hitch says nothing
    await w.run(1300);
    expect([a.text, b.text]).toEqual([FREEZE_TEXT, FREEZE_TEXT]);
    expect(panelOpen()).toEqual([true, true]); // the line is in the match menu's panel, which opens to show it
    await w.run(2000);
    expect([a.text, b.text]).toEqual(['', '']);
    expect(panelOpen()).toEqual([false, false]); // and no longer covers the arena once the fight moves
    expect([a.said, b.said].flat()).not.toContain(CONNECTION_LOST_TEXT);
    w.dispose();
  });

  it('a dropped link keeps its own line', async () => {
    const { w, a, b } = await fighting();
    await w.run(3000);
    a.link.cut(3000);
    await w.run(2500);
    expect(b.text).toBe(OPPONENT_AWAY_TEXT);
    await w.run(6000);
    expect([a.said, b.said].flat()).not.toContain(FREEZE_TEXT);
    w.dispose();
  });
});
