// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import type { TestWs } from '../../testing/net/fake-online-service';
import { click, q, rig, run, say, sessionWith, shown, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    h$.created.push({ launch });
    return { destroy: () => { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

/** A's fight is over and its result sent; B's link dies before B's result, on the real relay core. */
async function droppedOnCard(): Promise<{ r: Rig; a: HTMLElement; relay: ReturnType<typeof attachRelayCore> }> {
  const r = rig();
  const relay = attachRelayCore(r.h.svc, r.h.clock, { chat: true, rematch: true });
  const a = r.mount();
  const b = r.mount();
  click(a, 'quickFind');
  await r.h.flush();
  click(b, 'quickFind');
  await run(r, 200);
  click(a, 'quickReady');
  click(b, 'quickReady');
  await run(r, 3000);
  h$.created[0]?.launch.net?.onStatus?.('running', sessionWith(111) as never);
  h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 100);
  r.h.svc.refuseSockets = 1000; // B never gets back
  (r.h.svc.sockets[1] as TestWs).drop(1006);
  await relay.drop(1);
  await run(r, 100);
  return { r, a, relay };
}

const input = (a: HTMLElement): HTMLInputElement => q(a, 'chatInput') as HTMLInputElement;

describe('opponent drops on the result card before both results are in', () => {
  it('keeps the end line, closes the message box, and Play again finds a new search', async () => {
    const { r, a, relay } = await droppedOnCard();
    expect(say(a)).toContain('You won the match!');
    expect(input(a).disabled).toBe(true);
    expect(q(a, 'chatNote').textContent).toBe('Opponent is away');
    await run(r, 11_000);
    await relay.sweep();
    await run(r, 100);
    expect(say(a)).toContain('You won the match!');
    expect(input(a).disabled).toBe(true);
    click(a, 'quickAgain');
    await run(r, 500);
    expect(say(a)).toContain('Looking for an opponent');
    expect(shown(a, 'quickCancel')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('Play again pressed inside the drop grace still ends in a search, not an error', async () => {
    const { r, a, relay } = await droppedOnCard();
    click(a, 'quickAgain');
    await run(r, 11_000);
    await relay.sweep();
    await run(r, 500);
    expect(say(a)).toContain('Looking for an opponent');
    expect(shown(a, 'quickCancel')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });
});
