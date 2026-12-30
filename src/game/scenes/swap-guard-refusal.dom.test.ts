import { ARCADE_TEAM_BASE, ArcadeT, Cmd, RoundPhase, characterId as id, createMatch, createRenderView, step, type Command } from '@core/index';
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

import { arcadeSetup } from '../app/arcade-setup';
import { SwapFeedback } from './swap-feedback';

/** A real fight with Super and Weather both full: `cmd` is pressed, with Guard already held when `guard`. */
function press(cmd: Command, guard: boolean): { taken: boolean; lines: unknown[] } {
  show.mockClear();
  const world = createMatch(arcadeSetup({ player: id('morblass'), partner: id('fiara'), partner2: id('treenoc'), enemy: id('durrok'), enemyBench: [id('pax'), id('echo')], level: 'easy' }, 1));
  const view = createRenderView(world);
  while (view.arcade()?.phase !== RoundPhase.fight) step(world, [0, 0]);
  world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = 3000;
  world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.weatherCharge] = 1000;
  const held = guard ? Cmd.guard : 0;
  for (let i = 0; i < 10; i++) step(world, [held, 0]);
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0 });
  let taken = false;
  for (let tick = 0; tick < 20; tick++) {
    if (tick === 0) fb.noteAction(cmd); // as the Arena does: the press edge is noted before its step
    step(world, [held | (tick === 0 ? cmd : 0), 0]);
    const a = view.arcade();
    if (!a) throw new Error('no fight');
    taken ||= a.meter[0] < 3000 || a.weatherCharge[0] < 1000 || a.running(a.active(0));
    fb.checkSuperHold();
  }
  return { taken, lines: show.mock.calls.map((c) => c[0] as unknown) };
}

describe.each([
  ['Super', Cmd.super, "Can't use Super while guarding"],
  ['Weather', Cmd.weather, "Can't use Weather while guarding"],
  ['Run', Cmd.run, "Can't run while guarding"],
] as const)('a ready %s press with Guard held', (_name, cmd, line) => {
  it('says why it did nothing', () => {
    expect(press(cmd, true)).toEqual({ taken: false, lines: [line] });
  });

  it('says nothing when it takes', () => {
    expect(press(cmd, false)).toEqual({ taken: true, lines: [] });
  });
});
