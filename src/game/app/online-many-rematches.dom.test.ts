// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { peerStatus, type TestWs } from '../../testing/net/fake-online-service';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import { RESULTS_RANK_TITLE_ID } from '@ui/screens/results-title';
import { OPPONENT_AWAY_TEXT, resetRestMemory } from './online-quick-model';
import { click, play, rig, run, say, sessionWith, shown, type Rig } from './online-quick-kit';

const h$ = vi.hoisted((): { created: Array<{ launch: ArenaLaunch; destroyed: boolean }>; save: unknown } => ({ created: [], save: undefined }));

vi.mock('../platform/storage/create-save-store', () => ({
  createSaveStore: () => ({
    load: () => Promise.resolve({ ok: true, value: (h$.save ??= newEmptyState()) }),
    save: (s: SaveV2) => { h$.save = s; return Promise.resolve({ ok: true, value: s }); },
  }),
}));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = { launch, destroyed: false, destroy() { g.destroyed = true; queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
    h$.created.push(g);
    return g;
  },
}));

const listeners = new Map<string, Set<unknown>>();
beforeEach(() => {
  h$.created.length = 0;
  h$.save = undefined;
  resetRestMemory();
  listeners.clear();
  for (const [name, target] of [['window', window], ['document', document]] as const) {
    const add = target.addEventListener.bind(target);
    const remove = target.removeEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: unknown) => {
      const key = `${name}:${type}`;
      listeners.set(key, (listeners.get(key) ?? new Set()).add(fn));
      add(type, fn, o as AddEventListenerOptions);
    });
    vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: unknown) => {
      listeners.get(`${name}:${type}`)?.delete(fn);
      remove(type, fn, o as EventListenerOptions);
    });
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** What must not grow from fight to fight. */
function counts(r: Rig, a: HTMLElement) {
  const timers = (r.h as unknown as { timers: unknown[] }).timers.length;
  return {
    timers,
    sockets: r.h.svc.sockets.length,
    open: r.h.svc.sockets.filter((s) => (s as unknown as { readyState: number }).readyState === 1).length,
    clients: r.clients.length,
    games: h$.created.filter((g) => !g.destroyed).length,
    nodes: a.querySelectorAll('*').length,
    listeners: [...listeners].filter(([, s]) => s.size > 0).map(([k, s]) => `${k}=${String(s.size)}`).join(' '),
  };
}

const logOf = (n: HTMLElement): string[] => [...n.querySelectorAll('#chatLog .chat-text')].map((e) => e.textContent);
const noteOf = (n: HTMLElement): string => n.querySelector('#chatNote')?.textContent ?? '';

function sendChat(n: HTMLElement, line: string): void {
  const input = n.querySelector<HTMLInputElement>('#chatInput');
  if (!input) throw new Error('no chat input');
  input.value = line;
  input.dispatchEvent(new Event('input'));
  n.querySelector<HTMLButtonElement>('#chatSend')?.click();
}

describe('many Online fights in one page', () => {
  it.each([true, false])('nothing grows and nothing carries over (same opponent offered: %s)', async (rematch) => {
    const r = rig();
    attachRelayCore(r.h.svc, r.h.clock, { rematch, chat: true });
    const [a, b] = await play(r);
    const fighting: Array<ReturnType<typeof counts>> = [];
    const picking: Array<ReturnType<typeof counts>> = [];
    for (let fight = 1; fight <= 8; fight++) {
      const mine = h$.created.slice(-2);
      sendChat(a, `hi ${String(fight)}`);
      await run(r, 100);
      expect([logOf(a), logOf(b)]).toEqual([[`hi ${String(fight)}`], [`hi ${String(fight)}`]]);
      fighting.push(counts(r, a));
      for (const g of mine) g.launch.net?.onStatus?.('running', sessionWith(111) as never);
      for (const g of mine) g.launch.onEnd?.({ winner: fight % 2, activeSlot: 0, capturedIndices: [] });
      await run(r, 1500);
      click(a, 'quickAgain');
      click(b, 'quickAgain');
      await run(r, 4000);
      expect([shown(a, 'quickReady'), shown(b, 'quickReady')], `fight ${String(fight)}: ${say(a)} / ${say(b)}`).toEqual([true, true]);
      expect([logOf(a), noteOf(a), logOf(b), noteOf(b)]).toEqual([[], '', [], '']);
      picking.push(counts(r, a));
      click(a, 'quickReady');
      click(b, 'quickReady');
      await run(r, 3000);
      expect(h$.created).toHaveLength(2 * (fight + 1));
    }
    // Fights 1 and 2 (one lost, one won: the rank line) are the pattern every later pair repeats.
    for (const seen of [fighting, picking]) seen.forEach((c, i) => { expect(c, `fight ${String(i + 1)}`).toEqual(seen[i % 2]); });
    expect(picking[0]).toMatchObject({ sockets: 2, open: 2, clients: 2, games: 0 });
    expect(fighting[0]).toMatchObject({ sockets: 2, open: 2, clients: 2, games: 2 });
    r.unmounts.forEach((u) => { u(); });
    await run(r, 70_000);
    // The Escape handler of a screen left mid-fight removes itself on the next key press.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(counts(r, a)).toMatchObject({ timers: 0, open: 0, games: 0, listeners: '' });
  });
});

// The wire match id is one byte counted over every match the service starts, so a later fight in the same page can carry an
// earlier fight's number.
describe('a later fight that carries an earlier fight number', () => {
  const end = async (r: Rig, winner: number): Promise<void> => {
    for (const g of h$.created.slice(-2)) g.launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
    await run(r, 500);
  };
  const againWithSameNumber = async (r: Rig, a: HTMLElement, b: HTMLElement): Promise<void> => {
    r.h.svc.matchNo = 0;
    click(a, 'quickAgain');
    click(b, 'quickAgain');
    await run(r, 4000); // longer than the wait for the service's answer to a RESULT
    click(a, 'quickReady');
    click(b, 'quickReady');
    await run(r, 3000);
    expect(h$.created).toHaveLength(4);
  };

  it('counts for the rating and shows the new rank, not the old one', async () => {
    const r = rig();
    const [a, b] = await play(r);
    await end(r, 0); // the first screen wins: 1516, a title
    expect(a.querySelector(`#${RESULTS_RANK_TITLE_ID}`)).not.toBeNull();
    await againWithSameNumber(r, a, b);
    await end(r, 1); // and loses: 1499, no title
    expect(a.querySelector(`#${RESULTS_RANK_TITLE_ID}`)).toBeNull();
    r.unmounts.forEach((u) => { u(); });
  });

  it('still says when the new opponent drops, after a fight the lockstep had stopped', async () => {
    const r = rig();
    const [a, b] = await play(r);
    for (const g of h$.created) g.launch.net?.onStatus?.('desync', sessionWith(111, { desync: { tick: 50, local: 1, remote: 2 } }) as never);
    await run(r, 200);
    await againWithSameNumber(r, a, b);
    (r.h.svc.sockets[0] as TestWs).serve(peerStatus(1, 0));
    await run(r, 100);
    expect(say(a)).toBe(OPPONENT_AWAY_TEXT);
    r.unmounts.forEach((u) => { u(); });
  });
});
