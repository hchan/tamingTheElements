// @vitest-environment happy-dom
import {
  ARCADE_WORLD_BASE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step, World,
  type CharacterId, type MatchSetup, type ObservationView, type SimWorld,
} from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = false; } }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => undefined }) }));

import { mountArenaInput } from './arena-input';

const at = (field: number): number => ARCADE_WORLD_BASE + field;
const cleanups: (() => void)[] = [];
afterEach(() => { for (const off of cleanups.splice(0)) off(); });

/** A real 2v2 Arcade fight with the local two-player input mounted as the arena mounts it. */
function fight() {
  const pair = [{ character: 'fiara' as CharacterId, xp: 1 }, { character: CHARACTERS[0]?.id as CharacterId, xp: 1 }];
  const setup: MatchSetup = { simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: pair, p2: pair };
  const w: SimWorld = createMatch(setup);
  const a = w.state.arcade;
  a[at(ArcadeW.round)] = 1;
  a[at(ArcadeW.phase)] = RoundPhase.fight;
  a[at(ArcadeW.phaseUntil)] = 0;
  a[at(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  const view = createRenderView(w);
  const noteSwap = vi.fn<(swaps: number, side: number) => void>();
  const input = mountArenaInput({
    scene: {} as never, launch: { local2: true } as never, world: w, view, arcade: true, online: false,
    swapNotice: () => ({ noteSwap, noteAction: () => undefined }) as never, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
    clicks: [], cleanups,
  });
  const hero = (): number => view.arcade()?.active(1) ?? -1;
  let tags = 0;
  const tick = (): void => {
    const before = hero();
    step(w, [0, input.second?.observe({} as ObservationView) ?? 0]);
    if (hero() !== before) tags++;
  };
  const run = (ticks: number): void => { for (let i = 0; i < ticks; i++) tick(); };
  /** A short press of Player 2's Tag key (Period). */
  const tag = (): void => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Period' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Period' }));
  };
  const hitStop = (ticks: number): void => { a[at(ArcadeW.freezeUntil)] = (w.state.world[World.tick] ?? 0) + ticks; };
  run(2);
  return { view, noteSwap, run, tag, hitStop, tags: () => tags };
}

describe('Player 2 Tag in local two-player', () => {
  it('pressed during a hit-stop still tags, once', () => {
    const g = fight();
    g.hitStop(10);
    g.tag();
    g.run(5);
    expect(g.view.arcade()?.frozen).toBe(true);
    expect(g.tags()).toBe(0);
    g.run(200);
    expect(g.tags()).toBe(1);
    expect(g.noteSwap.mock.calls).toEqual([[Cmd.swap1, 1]]);
  });

  it('pressed outside a hit-stop tags once', () => {
    const g = fight();
    g.tag();
    g.run(200);
    expect(g.tags()).toBe(1);
  });
});
