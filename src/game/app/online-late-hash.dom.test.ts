// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import type { TestWs } from '../../testing/net/fake-online-service';
import { click, frames, rig, run, say, sessionWith } from './online-quick-kit';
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

/** HASH frame type on the wire. */
const HASH = 0x41;

describe('a checkpoint still unsent when the match ends', () => {
  it('is not sent after Play again has left the match', async () => {
    const r = rig();
    attachRelayCore(r.h.svc, r.h.clock, {});
    const a = r.mount();
    const b = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    click(b, 'quickFind');
    await run(r, 200);
    click(a, 'quickReady');
    click(b, 'quickReady');
    await run(r, 3000);
    // Two checkpoints, one report a second: the last one (the knockout tick) waits its turn.
    const sess = sessionWith(111, { setPeerAway: () => undefined, checkpoints: () => [[50, 111], [120, 999]] } as never) as never;
    for (const i of [0, 1]) {
      h$.created[i]?.launch.net?.onStatus?.('running', sess);
      h$.created[i]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
    }
    await run(r, 1500);
    const ws = r.h.svc.sockets[0] as TestWs;
    // The service's answers are still on their way.
    const emit = ws.emit.bind(ws);
    const later: Array<Parameters<typeof emit>> = [];
    ws.emit = ((...args: Parameters<typeof emit>) => { later.push(args); return true; }) as typeof ws.emit;
    click(a, 'quickAgain');
    await r.h.flush();
    const before = frames(ws, HASH);
    h$.created[0]?.launch.net?.onStatus?.('ended', sess);
    await r.h.flush();
    ws.emit = emit;
    for (const args of later) emit(...args);
    await run(r, 500);
    expect(frames(ws, HASH)).toBe(before);
    expect(say(a)).toContain('Looking for an opponent');
    r.unmounts.forEach((u) => { u(); });
  });
});
