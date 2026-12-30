import { Cmd, RandomBot, RoundPhase, collectCommands, createMatch, createRenderView, step, type CharacterId } from '@core/index';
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

import { DEFAULT_PICK } from '../app/arcade-pick';
import { arcadeSetup } from '../app/arcade-setup';
import { SWAP_BUSY_TICKS } from '../hud/swap-notice';
import { SwapFeedback } from './swap-feedback';

/** A real match between two bots, with the feedback reading it as the Arena does. */
function match() {
  const world = createMatch(arcadeSetup({ ...DEFAULT_PICK, partner: 'pax' as CharacterId }, 1, false));
  const view = createRenderView(world);
  const agents = [new RandomBot('p1'), new RandomBot('p2')] as const;
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0 });
  const tick = (): void => { step(world, collectCommands(world, agents)); };
  const runTo = (phase: number): void => {
    for (let i = 0; i < 40000 && view.arcade()?.phase !== phase; i++) tick();
    expect(view.arcade()?.phase).toBe(phase);
  };
  return { fb, view, tick, runTo };
}

describe('a swap press after the round is over', () => {
  it.each([['K.O.', RoundPhase.ko], ['round end', RoundPhase.roundEnd]])('says nothing during the %s', (_name, phase) => {
    const g = match();
    g.runTo(RoundPhase.fight);
    g.runTo(phase);
    show.mockClear();
    g.fb.noteSwap(Cmd.swap1);
    for (let i = 0; i <= SWAP_BUSY_TICKS + 40; i++) { g.tick(); g.fb.checkBusySwap(g.view.arcade()?.gameTick); }
    expect(show.mock.calls).toEqual([]);
  });

  it('drops a press still waiting when the K.O. lands', () => {
    const g = match();
    g.runTo(RoundPhase.fight);
    g.fb.noteSwap(Cmd.swap1);
    g.runTo(RoundPhase.ko);
    show.mockClear();
    g.fb.checkBusySwap((g.view.arcade()?.gameTick ?? 0) + SWAP_BUSY_TICKS + 1);
    expect(show.mock.calls).toEqual([]);
  });

  it('still says the round has not started during the intro', () => {
    const g = match();
    g.tick();
    expect(g.view.arcade()?.phase).toBe(RoundPhase.intro);
    show.mockClear();
    g.fb.noteSwap(Cmd.swap1);
    expect(show).toHaveBeenCalledWith("Can't swap: round not started", 0);
  });
});
