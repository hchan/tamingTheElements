// @vitest-environment happy-dom
// Keyboard focus on the Online screen while the screen redraws by itself (queue frames, rematch notices).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import type { TestWs } from '../../testing/net/fake-online-service';
import { REMATCH_CAP_BIT } from '../net/ws/rematch-protocol';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_HOST_ID } from './online-lobby-view';
import { click, memoryStorage, play, q, rig, run, say, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroy() { queueMicrotask(() => once?.()); },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h$.created.push(g);
    return g;
  },
}));

const NOTICE_PEER_OFFERED = Uint8Array.of(0x29, 0);
/** QUEUED with a new waiting time: the line under the heading is redrawn. */
const QUEUED_9S = Uint8Array.of(0x12, 0, 9);
const socket = (r: Rig): TestWs => r.h.svc.sockets[0] as TestWs;

let live: Rig | undefined;
beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  live?.unmounts.forEach((u) => { u(); });
  live = undefined;
  document.body.replaceChildren();
});

const named = (): Rig => (live = rig(undefined, { name: () => 'Bo' }, memoryStorage()));

describe('Online: a redraw leaves the keyboard where the player put it', () => {
  it('typing a display name while queued is not interrupted by the next queue update', async () => {
    const r = named();
    const a = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    expect(document.activeElement).toBe(q(a, 'quickCancel'));
    const name = q(a, 'displayName') as HTMLInputElement;
    name.focus();
    name.value = 'Bob';
    const before = say(a);
    socket(r).serve(QUEUED_9S);
    expect(say(a)).not.toBe(before); // the queue line was redrawn
    expect(document.activeElement).toBe(name);
  });

  it('a queue update keeps focus on the queue control the player is on, and recovers a lost focus', async () => {
    const r = named();
    const a = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    (document.activeElement as HTMLElement).blur();
    socket(r).serve(QUEUED_9S);
    expect(document.activeElement).toBe(q(a, 'quickCancel'));
  });

  it('an open-games list that goes away while focused hands the keys to the button that asks for it again', async () => {
    const r = named();
    r.h.svc.caps = 2;
    const a = r.mount();
    click(a, LOBBY_SHOW_ID);
    await run(r, 1500);
    q(a, LOBBY_HOST_ID).focus();
    expect(document.activeElement).toBe(q(a, LOBBY_HOST_ID));
    r.h.svc.refuseSockets = 1000;
    socket(r).drop(1006);
    await run(r, 120_000);
    expect(a.textContent).toContain('Open games unavailable');
    expect(document.activeElement).toBe(q(a, LOBBY_SHOW_ID));
  });

  it('on the result card an opponent rematch notice does not pull focus from Back to Play again', async () => {
    const r = (live = rig());
    r.h.svc.caps = REMATCH_CAP_BIT;
    const [a] = await play(r);
    h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
    await run(r, 100);
    expect(document.activeElement).toBe(q(a, 'quickAgain'));
    q(a, 'quickBack').focus();
    const before = say(a);
    socket(r).serve(NOTICE_PEER_OFFERED);
    await run(r, 100);
    expect(say(a)).not.toBe(before); // the card was redrawn with the notice
    expect(document.activeElement).toBe(q(a, 'quickBack'));
  });

  it('a second Enter after Ready does not reach Leave, which gives the match up', async () => {
    const r = (live = rig());
    const a = r.mount();
    const b = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    click(b, 'quickFind');
    await r.h.flush();
    r.h.svc.wire(r.h.svc.sockets[0] as TestWs, r.h.svc.sockets[1] as TestWs);
    await run(r, 100);
    q(a, 'quickReady').focus();
    click(a, 'quickReady');
    expect(q(a, 'quickLeave').hidden).toBe(false); // still one Tab away
    expect(document.activeElement).toBe(a.querySelector('h1'));
  });

  it('after Show open games the keys are on the list, not on Find an opponent', async () => {
    const r = named();
    r.h.svc.caps = 2;
    const a = r.mount();
    q(a, LOBBY_SHOW_ID).focus();
    click(a, LOBBY_SHOW_ID);
    expect(document.activeElement).not.toBe(q(a, 'quickFind'));
    const list = document.activeElement as HTMLElement;
    expect(list.getAttribute('aria-label')).toBe('Open games');
    await run(r, 1500);
    expect(list.contains(q(a, LOBBY_HOST_ID))).toBe(true); // the list arrived where the keys are
    expect(document.activeElement).toBe(list);
  });

  it('the result card keeps the finished arena but not its fight buttons, which are invisible Tab stops', async () => {
    const r = (live = rig());
    const [a] = await play(r);
    expect(a.querySelectorAll('button.touchBtn').length).toBeGreaterThan(0);
    h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
    await run(r, 100);
    expect(a.querySelector('#game')).not.toBeNull();
    expect(a.querySelectorAll('button.touchBtn')).toHaveLength(0);
  });
});
