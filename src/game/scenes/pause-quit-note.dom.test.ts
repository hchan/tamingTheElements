// @vitest-environment happy-dom
import { createMatch, createRenderView, DEFAULT_SIM_FLAGS, type CharacterId, type MatchSetup } from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = false; } }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));

import { mountArenaInput } from './arena-input';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const off of cleanups.splice(0)) off();
  document.body.replaceChildren();
});

/** A fight's input and pause menu, mounted as the arena mounts them. */
function mount(launch: object): void {
  const pair = [{ character: 'fiara' as CharacterId, xp: 1 }];
  const setup: MatchSetup = { simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: pair, p2: pair };
  const world = createMatch(setup);
  mountArenaInput({
    scene: {} as never, launch: launch as never, world, view: createRenderView(world), arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
    clicks: [], cleanups,
  }).pauseDialog.open();
}

describe('the pause menu of a fight that quitting would cost something', () => {
  it('says so beside Quit to menu, which reads it out', () => {
    mount({ quitNote: 'Quit to menu ends this Survival run.' });
    const exit = document.getElementById('pauseExit');
    const note = document.getElementById(exit?.getAttribute('aria-describedby') ?? '');
    expect(note?.textContent).toBe('Quit to menu ends this Survival run.');
    expect(note?.nextElementSibling).toBe(exit);
  });

  it('adds nothing to any other fight', () => {
    mount({});
    expect(document.getElementById('pauseQuitNote')).toBeNull();
    expect(document.getElementById('pauseExit')?.hasAttribute('aria-describedby')).toBe(false);
  });
});
