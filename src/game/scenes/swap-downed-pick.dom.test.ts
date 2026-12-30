// In 3v3 a Tag2 press on the knocked-out partner's box must not say there is no partner (a living one is in the other box).
import { Cmd, RoundPhase, characterId, createMatch, createRenderView, step } from '@core/index';
import { describe, expect, it, vi } from 'vitest';
import { arcadeSetup } from '../app/arcade-setup';
import { SwapFeedback } from './swap-feedback';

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

const c = characterId;

/** A real 3v3 fight with the given bench heroes (ids 1, 2) knocked out. */
function fight(down: readonly number[]) {
  const world = createMatch(arcadeSetup({ player: c('sindarosa'), partner: c('fiara'), partner2: c('curomo'), enemy: c('lavax'), level: 'normal' }, 1));
  const view = createRenderView(world);
  for (let t = 0; t < 1000 && view.arcade()?.phase !== RoundPhase.fight; t++) step(world, [0, 0]);
  for (const id of down) world.state.hp[id] = 0;
  for (let t = 0; t < 100; t++) step(world, [0, 0]);
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0 });
  return { fb, view };
}

describe('a Tag press on a knocked-out partner', () => {
  it('says that partner is knocked out while the other one can still come in', () => {
    show.mockClear();
    const { fb, view } = fight([1]);
    expect(view.actionBar(0)?.swaps.map((w) => w.dead)).toEqual([false, true]);
    fb.noteSwap(Cmd.swap2);
    expect(show).toHaveBeenCalledWith("Can't swap: that partner is knocked out", 0);
  });

  it('still says there is no partner once both are down', () => {
    show.mockClear();
    const { fb } = fight([1, 2]);
    fb.noteSwap(Cmd.swap2);
    expect(show).toHaveBeenCalledWith("Can't swap: no partner to tag in", 0);
  });
});
