// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import {
  FREEZE_TEXT, LEFT_PAGE_TEXT, OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, RECONNECTING_PREFIX, resetRestMemory,
  START_WAIT_TEXT, WAITING_PICK_TEXT,
} from './online-quick-model';

/**
 * The smaller faults of a bad connection (online-small-faults-1227), with two real Online screens over the real relay rules:
 * a reload mid-fight, Ready while the link is down, leaving on the hero pick, the ended screen's last line, and the first
 * second of a fight whose other side is still loading.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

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

interface Picking {
  readonly w: OnlineWorld;
  readonly a: Player;
  readonly b: Player;
  /** `pageHide[0]` is the first player's own page-close listener (the two screens share one window here). */
  readonly pageHide: (() => void)[];
}

/** Both on the hero pick screen. */
async function picking(): Promise<Picking> {
  const pageHide: (() => void)[] = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, o) => {
    if (type === 'pagehide') pageHide.push(fn as () => void);
    add(type, fn, o);
  });
  const w = new OnlineWorld(new LinkNet(41, { latencyMs: 50, jitterMs: 20, loss: 0 }));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  return { w, a, b, pageHide };
}

async function fighting(): Promise<Picking> {
  const p = await picking();
  p.a.click('quickReady');
  p.b.click('quickReady');
  await p.w.until('the arena', () => !!p.a.arena && !!p.b.arena, 5000);
  await p.w.run(3000);
  return p;
}

describe('Online: the page is reloaded mid-fight', () => {
  it('says once, on the start screen, that the match ended because the page was left', async () => {
    const { w, a, pageHide } = await fighting();
    pageHide[0]?.();
    w.reload(0);
    expect(a.text).toBe(LEFT_PAGE_TEXT);
    await w.run(2000);
    expect(a.text).toBe(LEFT_PAGE_TEXT);
    expect(a.can('quickFind')).toBe(true);
    w.reload(0);
    expect(a.text).toBe('');
    w.dispose();
  });

  it('the line goes once a new search starts', async () => {
    const { w, a, pageHide } = await fighting();
    pageHide[0]?.();
    w.reload(0);
    a.click('quickFind');
    await w.run(500);
    a.click('quickCancel');
    expect(a.text).toBe('');
    w.dispose();
  });

  it('nothing is said after a reload on the hero pick, or after Leave mid-fight', async () => {
    const early = await picking();
    early.pageHide[0]?.();
    early.w.reload(0);
    expect(early.a.text).toBe('');
    early.w.dispose();
    vi.restoreAllMocks();
    const { w, a } = await fighting();
    a.click('quickLeave');
    w.reload(0);
    expect(a.text).toBe('');
    w.dispose();
  });

  it('nothing is said when the fight was already decided', async () => {
    const { w, a, pageHide } = await fighting();
    await w.until('the result', () => a.can('quickAgain'), 40_000);
    pageHide[0]?.();
    w.reload(0);
    expect(a.text).toBe('');
    w.dispose();
  });
});

describe('Online: Ready while the link is down', () => {
  it.each([{ first: 'we choose first', theirs: false }, { first: 'their choice is already in', theirs: true }])(
    'keeps the reconnect line ($first), then moves on once the link is back',
    async ({ theirs }) => {
      const { w, a, b } = await picking();
      if (theirs) b.click('quickReady');
      await w.run(500);
      a.link.cut(2500);
      await w.until('the reconnect line', () => a.text.startsWith(RECONNECTING_PREFIX), 2000);
      a.said.length = 0;
      a.click('quickReady');
      expect(a.text).toContain(RECONNECTING_PREFIX);
      await w.run(200);
      expect(a.said.filter((t) => !t.startsWith(RECONNECTING_PREFIX))).toEqual([]);
      if (!theirs) {
        await w.until('the waiting line', () => a.text === WAITING_PICK_TEXT, 6000);
        b.click('quickReady');
      }
      await w.until('the arena', () => !!a.arena && !!b.arena, 8000);
      w.dispose();
    },
  );

  it('keeps the line about the opponent whose link is down', async () => {
    const { w, a, b } = await picking();
    b.link.cut(2500);
    await w.until('the away line', () => a.text === OPPONENT_AWAY_TEXT, 2000);
    a.click('quickReady');
    expect(a.text).toBe(OPPONENT_AWAY_TEXT);
    await w.until('the waiting line', () => a.text === WAITING_PICK_TEXT, 6000);
    w.dispose();
  });
});

const WAYS = [
  { name: 'presses Leave', leave: (p: Picking) => { p.a.click('quickLeave'); } },
  { name: 'goes back to the menu', leave: (p: Picking) => { p.w.reload(0); } },
  { name: 'closes or reloads the page', leave: (p: Picking) => { p.pageHide[0]?.(); } },
];

describe('Online: a player leaves on the hero pick', () => {
  it.each(WAYS)('$name: the other is told at once and can be matched again', async ({ leave }) => {
    const p = await picking();
    const { w, a, b } = p;
    leave(p);
    await w.run(500);
    expect(b.text).toBe(OPPONENT_LEFT_TEXT);
    expect(b.can('quickAgain')).toBe(true);
    expect(b.can('quickBack')).toBe(true);
    w.reload(0);
    b.click('quickAgain');
    await w.run(500);
    a.click('quickFind');
    await w.until('a new pick screen', () => a.can('quickReady') && b.can('quickReady'), 5000);
    await w.run(70_000); // the relay's late notices about the old match change nothing
    expect(b.can('quickReady')).toBe(true);
    expect(b.said).not.toContain(OPPONENT_AWAY_TEXT);
    w.dispose();
  });

  it('the one already waiting is told too', async () => {
    const p = await picking();
    const { w, a, b } = p;
    b.click('quickReady');
    await w.run(500);
    a.click('quickLeave');
    await w.run(500);
    expect(b.text).toBe(OPPONENT_LEFT_TEXT);
    expect(b.can('quickAgain')).toBe(true);
    w.dispose();
  });

  it('"Find a new opponent" tells the one still choosing', async () => {
    const { w, a, b } = await picking();
    a.click('quickReady');
    await w.run(61_000);
    a.click('quickNewOpponent');
    await w.run(500);
    expect(b.text).toBe(OPPONENT_LEFT_TEXT);
    w.dispose();
  });
});

describe('Online: Play again after the other player left mid-fight', () => {
  // Found by the picture run: the relay still holds the old match, so a join on the same socket was answered "busy".
  it.each(WAYS)('the other $name: the search starts and finds a match', async ({ leave }) => {
    const p = await fighting();
    const { w, a, b } = p;
    leave(p);
    await w.until('the end line', () => b.can('quickAgain'), 3000);
    w.reload(0);
    b.click('quickAgain');
    await w.run(3000);
    expect(b.text).toContain('Looking for an opponent');
    a.click('quickFind');
    await w.until('a new pick screen', () => a.can('quickReady') && b.can('quickReady'), 5000);
    w.dispose();
  });
});

describe('Online: the other side is still loading at the start', () => {
  it('says it is waiting for the opponent, not for the connection', async () => {
    const { w, a, b } = await picking();
    b.hidden = true; // their arena draws no frame yet, as while its code and art load
    a.click('quickReady');
    b.click('quickReady');
    await w.until('the arena', () => !!a.arena && !!b.arena, 5000);
    await w.run(2500);
    expect(a.text).toBe(START_WAIT_TEXT);
    expect(a.said).not.toContain(FREEZE_TEXT);
    b.hidden = false;
    await w.run(1000);
    expect(a.text).toBe('');
    w.dispose();
  });
});

describe('Online: the ended screen with the arena still up', () => {
  it('puts the arena after the rows the screen adds, so the rank line is not under it', async () => {
    // happy-dom does no layout: the stylesheet is the fact here, the picture in docs/qa is the proof.
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, encoding: 'utf8') => string };
    expect(readFileSync('src/ui/styles/online-ended.css', 'utf8')).toMatch(/\.onlineEnded > #game:not\(:empty\) \{[^}]*\border: 1;/);
  });
});
