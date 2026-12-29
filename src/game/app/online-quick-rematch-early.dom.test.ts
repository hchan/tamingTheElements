// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import { resetRestMemory } from './online-quick-model';
import { click, play, rig, run, say, sessionWith, shown, type Rig } from './online-quick-kit';
import { QUICK_FAILURE_ID } from './online-quick-view';
import { REMATCH_OFFER_TIMEOUT_MS, REMATCH_TEXT } from './online-rematch';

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

const finish = (i: number): void => { h$.created[i]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] }); };

/** Two screens over the real RelayCore with rematch on; only A has reached the result screen (B's device runs a little behind). */
async function onlyAEnded(): Promise<{ r: Rig; a: HTMLElement; b: HTMLElement }> {
  const r = rig();
  attachRelayCore(r.h.svc, r.h.clock, { rematch: true });
  const [a, b] = await play(r);
  for (const i of [0, 1]) h$.created[i]?.launch.net?.onStatus?.('running', sessionWith(111) as never);
  finish(0);
  await run(r, 200);
  return { r, a, b };
}

describe('Play again pressed before the opponent has reached the result screen', () => {
  it('still brings the same two players together', async () => {
    const { r, a, b } = await onlyAEnded();
    click(a, 'quickAgain');
    await run(r, 3000);
    expect(say(a)).toBe(REMATCH_TEXT.waiting);
    finish(1);
    await run(r, 500);
    expect(say(b)).toBe(REMATCH_TEXT.peerOffered);
    click(b, 'quickAgain');
    await run(r, 500);
    expect([shown(a, 'quickReady'), shown(b, 'quickReady')]).toEqual([true, true]);
    r.unmounts.forEach((u) => { u(); });
  });


  it('leaves the old match and searches on a new socket when the opponent never gets there', async () => {
    const { r, a } = await onlyAEnded();
    click(a, 'quickAgain');
    await run(r, REMATCH_OFFER_TIMEOUT_MS + 3000);
    expect(say(a)).toContain(`${REMATCH_TEXT.noRematchNote}Looking for an opponent...`);
    expect(shown(a, QUICK_FAILURE_ID)).toBe(false);
    expect(r.h.svc.sockets).toHaveLength(3);
    r.unmounts.forEach((u) => { u(); });
  });
});
