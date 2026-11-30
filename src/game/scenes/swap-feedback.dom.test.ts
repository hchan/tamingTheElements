import { Cmd, RoundPhase, type RenderView } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

const show = vi.fn();
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));
vi.mock('../hud/swap-notice', async (orig) => ({
  ...(await orig<typeof import('../hud/swap-notice')>()),
  SwapNotice: class {
    current = '';
    show = show;
    clear(): void { /* none */ }
    update(): void { /* none */ }
    destroy(): void { /* none */ }
  },
}));

import { SwapFeedback } from './swap-feedback';

function make(side: 0 | 1 | undefined) {
  const swapBlock = vi.fn<(team: number, slot: number) => undefined>(() => undefined);
  const actionBar = vi.fn<(team: number) => unknown>(() => ({ swapReadyTick: 0, tick: 0, swaps: [1] }));
  const arcade = { frozen: false, gameTick: 0, phase: RoundPhase.fight, swapBlock, meter: [3000, 0], weatherCharge: [0, 0] };
  const view = { arcade: () => arcade, actionBar, forEachCharacter: () => undefined } as unknown as RenderView;
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0, side: side === undefined ? undefined : () => side });
  return { fb, swapBlock, actionBar };
}

describe('SwapFeedback side', () => {
  it('asks the sim about the local team on a swap press', () => {
    const g = make(1);
    g.fb.noteSwap(1);
    expect(g.swapBlock.mock.calls[0]?.[0]).toBe(1);
    expect(g.actionBar).toHaveBeenCalledWith(1);
    const h = make(undefined);
    h.fb.noteSwap(1);
    expect(h.swapBlock.mock.calls[0]?.[0]).toBe(0);
  });
  it('checks the local team meter for a Super press', () => {
    show.mockClear();
    make(1).fb.noteAction(Cmd.super);
    expect(show).toHaveBeenCalledWith('Super not ready', 0);
    show.mockClear();
    make(0).fb.noteAction(Cmd.super);
    expect(show).not.toHaveBeenCalled();
  });
});
