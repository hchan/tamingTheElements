// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { play, rig, run, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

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

const marked = (n: HTMLElement): boolean => [...n.classList].some((c) => c.startsWith('montage-step-'));

async function endedHeading(vsMontage: boolean): Promise<{ r: Rig; heading: HTMLElement }> {
  const r = rig(undefined, undefined, undefined, { vsMontage });
  const [a] = await play(r);
  h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 100);
  // Wait for the ended card (and, with the flag on, its montage step) instead of a real sleep (dom-no-real-sleeps).
  const heading = await vi.waitFor(() => {
    const h = a.querySelector<HTMLElement>('h1');
    if (!h || (vsMontage && h.dataset.montageStep === undefined)) throw new Error('no ended heading yet');
    return h;
  });
  return { r, heading };
}

describe('online results match-end montage (?ff=vsMontage)', () => {
  it('flag on: the heading carries the montage step and closing the card clears it', async () => {
    const { r, heading } = await endedHeading(true);
    expect(heading.dataset.montageStep).toBeDefined();
    expect(marked(heading)).toBe(true);
    for (const u of r.unmounts) u();
    expect(heading.dataset.montageStep).toBeUndefined();
    expect(marked(heading)).toBe(false);
  });

  it('flag off: no montage marks', async () => {
    const { heading } = await endedHeading(false);
    expect(heading.dataset.montageStep).toBeUndefined();
    expect(marked(heading)).toBe(false);
  });
});
