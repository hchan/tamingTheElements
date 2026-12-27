// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import type { ServedWs } from '../../testing/net/fake-online-service';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import { OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';
import { click, play, rig, run, say, sessionWith, shown, type Rig } from './online-quick-kit';
import { REMATCH_OFFER_TIMEOUT_MS, REMATCH_PEER_OFFER_LAPSE_MS, REMATCH_TEXT } from './online-rematch';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = { launch, destroy() { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
    h$.created.push(g);
    return g;
  },
}));

beforeEach(() => { h$.created.length = 0; resetRestMemory(); });
afterEach(() => { document.body.replaceChildren(); });

/** Two screens over the real RelayCore with rematch on; their match ends agreed, so the relay's 60 s rematch window starts now. */
async function ended(): Promise<{ r: Rig; a: HTMLElement; b: HTMLElement }> {
  const r = rig();
  attachRelayCore(r.h.svc, r.h.clock, { rematch: true });
  const [a, b] = await play(r);
  for (const i of [0, 1]) h$.created[i]?.launch.net?.onStatus?.('running', sessionWith(111) as never);
  for (const i of [0, 1]) h$.created[i]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 200);
  return { r, a, b };
}

const bothMatchedAgain = async (r: Rig, a: HTMLElement, b: HTMLElement): Promise<void> => {
  await run(r, 500);
  expect([shown(a, 'quickReady'), shown(b, 'quickReady')]).toEqual([true, true]);
};

describe('a rematch offer that expired on the other side', () => {
  it('does not stay on screen when the relay says nothing (withdraw after the 60 s window)', async () => {
    const { r, a, b } = await ended();
    await run(r, 50_000);
    click(a, 'quickAgain');
    await run(r, 200);
    expect(say(b)).toBe(REMATCH_TEXT.peerOffered);
    await run(r, REMATCH_PEER_OFFER_LAPSE_MS + 1500);
    expect(say(a)).toContain('No rematch this time.'); // A gave up and queued
    expect(say(b)).toBe(OPPONENT_LEFT_TEXT);
    click(b, 'quickAgain');
    await bothMatchedAgain(r, a, b);
    r.unmounts.forEach((u) => { u(); });
  });

  it('Play again pressed after the offer expired but before the line lapses still finds a match', async () => {
    const { r, a, b } = await ended();
    await run(r, 50_000);
    click(a, 'quickAgain');
    await run(r, REMATCH_OFFER_TIMEOUT_MS + 1500);
    expect(say(b)).toBe(REMATCH_TEXT.peerOffered);
    click(b, 'quickAgain');
    await bothMatchedAgain(r, a, b);
    r.unmounts.forEach((u) => { u(); });
  });

  // Inside the window the order of A's withdraw and queue join does not matter: either one tells B.
  it.each(['as sent', 'join first'] as const)('inside the window the relay tells the other side (%s)', async (order) => {
    const { r, a, b } = await ended();
    const svc = r.h.svc;
    const handle = svc.onFrame.bind(svc);
    let held: (() => void) | undefined;
    if (order === 'join first') {
      svc.onFrame = (ws: ServedWs, f: Uint8Array): void => {
        if (f[0] === 0x28 && f[1] === 0) { held = () => { handle(ws, f); }; return; }
        handle(ws, f);
        if (f[0] === 0x10 && held !== undefined) { const h = held; held = undefined; void r.h.flush().then(h); }
      };
    }
    click(a, 'quickAgain');
    await run(r, REMATCH_OFFER_TIMEOUT_MS + 1500);
    expect(held).toBeUndefined();
    expect(say(b)).toBe(OPPONENT_LEFT_TEXT);
    r.unmounts.forEach((u) => { u(); });
  });
});
