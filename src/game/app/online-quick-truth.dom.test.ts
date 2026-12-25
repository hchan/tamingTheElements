// @vitest-environment happy-dom
// What the Online screen says and shows must be what it does (ideas/done/online-screens-truth-check-1224.md).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LockstepSession } from '@core/index';
import type { TestWs } from '../../testing/net/fake-online-service';
import { REMATCH_CAP_BIT } from '../net/ws/rematch-protocol';
import type { ArenaLaunch } from '../scenes/launch';
import { ensureDisplayName } from './display-name';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_HOST_ID } from './online-lobby-view';
import { click, frames, memoryStorage, play, q, rig, run, say, sessionWith, shown, WALL, type Rig } from './online-quick-kit';
import { netStatusText, OPPONENT_LEFT_TEXT, resetRestMemory, REST_KEY } from './online-quick-model';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = { host, launch, destroy() { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
    h$.created.push(g);
    return g;
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

const done = (r: Rig): void => { r.unmounts.forEach((u) => { u(); }); };

/** Two matched screens; the first one's match ends (it won) on a relay that offers rematch. */
async function ended(): Promise<{ r: Rig; a: HTMLElement; ws: TestWs }> {
  const r = rig();
  r.h.svc.caps = REMATCH_CAP_BIT;
  const [a] = await play(r);
  h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 100);
  return { r, a, ws: r.h.svc.sockets[0] as TestWs };
}

describe('result screen when the opponent goes and Play again was not pressed', () => {
  it.each([
    ['the opponent left', [[0x29, 2]]],
    ['the opponent offered and then withdrew', [[0x29, 0], [0x29, 1]]],
  ])('%s: says so and does not search on its own', async (_name, notices) => {
    const { r, a, ws } = await ended();
    const queued = frames(ws, 0x10);
    for (const n of notices) ws.serve(Uint8Array.from(n));
    await run(r, 200);
    expect(frames(ws, 0x10)).toBe(queued);
    expect(shown(a, 'quickAgain')).toBe(true);
    expect(shown(a, 'quickBack')).toBe(true);
    expect(say(a)).toBe(OPPONENT_LEFT_TEXT);
    click(a, 'quickAgain');
    await run(r, 200);
    expect(frames(ws, 0x10)).toBe(queued + 1);
    done(r);
  });
});

describe('the switched-tabs line', () => {
  it('goes away when the opponent is back', async () => {
    const r = rig();
    const [a] = await play(r);
    const status = h$.created[0]?.launch.net?.onStatus;
    const session = sessionWith(1) as unknown as LockstepSession;
    status?.('remote-paused', session);
    expect(say(a)).toBe(netStatusText('remote-paused', undefined));
    status?.('running', session);
    expect(say(a)).toBe('');
    done(r);
  });
});

describe('hero pick', () => {
  it.each([
    [2, 1],
    [1, 2],
    [3, 2],
    [2, 3],
  ])('never shows one hero twice (select %i set to the hero in select %i)', async (to, from) => {
    const r = rig();
    const a = r.mount();
    const b = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    click(b, 'quickFind');
    await r.h.flush();
    r.h.svc.wire(r.h.svc.sockets[0] as TestWs, r.h.svc.sockets[1] as TestWs);
    await run(r, 100);
    const sels = [1, 2, 3].map((i) => q(a, `quickRace${String(i)}`) as HTMLSelectElement);
    const sel = sels[to - 1] as HTMLSelectElement;
    sel.value = (sels[from - 1] as HTMLSelectElement).value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(new Set(sels.map((s) => s.value)).size).toBe(3);
    done(r);
  });
});

describe('resting on arrival', () => {
  it('offers no open games until the rest is over', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.storage.setItem(REST_KEY, String(WALL + 60_000));
    const n = r.mount();
    expect(say(n)).toContain('resting');
    expect(n.querySelector(`#${LOBBY_SHOW_ID}`)).toBeNull();
    await run(r, 61_000);
    expect(shown(n, 'quickFind')).toBe(true);
    expect(n.querySelector(`#${LOBBY_SHOW_ID}`)).not.toBeNull();
    done(r);
  });
});

describe('Your name when storage refuses writes', () => {
  it('a hosted game carries the name the field shows', async () => {
    const storage = memoryStorage();
    storage.setItem = () => { throw new Error('quota'); };
    let calls = 0;
    const r = rig(undefined, { name: () => ensureDisplayName(storage, (max) => calls++ % max) }, storage);
    r.h.svc.caps = 2;
    const n = r.mount();
    const field = n.querySelector<HTMLInputElement>('.display-name input');
    click(n, LOBBY_SHOW_ID);
    await run(r, 1500);
    click(n, LOBBY_HOST_ID);
    const open = (r.h.svc.sockets[0] as TestWs).sent.find((f) => f[0] === 0x26);
    expect(field?.value).toBeTruthy();
    expect(open && new TextDecoder().decode(open.slice(6))).toBe(field?.value);
    done(r);
  });
});

describe('a redial that reaches the service but cannot resume the match', () => {
  it('does not claim the service could not be reached', async () => {
    const r = rig();
    const [a] = await play(r);
    r.h.svc.resumeSessions = false;
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await run(r, 5000);
    expect(say(a)).toBe('Reconnected, but the match could not be resumed. Try again to find a new one.');
    expect(shown(a, 'quickRetry')).toBe(true);
    const sockets = r.h.svc.sockets.length;
    click(a, 'quickRetry');
    await run(r, 200);
    expect(r.h.svc.sockets.length).toBe(sockets + 1); // the old connection was closed: Try again starts over
    done(r);
  });
});

describe('a queue time the service does not know', () => {
  it('shows no number', async () => {
    const r = rig();
    const a = r.mount();
    click(a, 'quickFind');
    await run(r, 100);
    (r.h.svc.sockets[0] as TestWs).serve(Uint8Array.of(0x12, 0xff, 0xff));
    await run(r, 100);
    expect(say(a)).toBe('Looking for an opponent...');
    done(r);
  });
});
