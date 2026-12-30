import { ARCADE_E, ArcadeE, Cmd, RoundPhase, SimEventKind, characterId as id, createMatch, createRenderView, step, type RenderArcade, type RenderView } from '@core/index';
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

const LINE = "Can't freeze the foe right now";

/** A real fight: a water hero with 2 orbs or more presses Element with the foe `gap` px away. */
function press(gap: number, hitStop = false, early = 0, stun = 0, again = -1): { casts: number; lines: unknown[] } {
  show.mockClear();
  const world = createMatch(arcadeSetup({ player: id('morblass'), partner: id('fiara'), partner2: id('treenoc'), enemy: id('durrok'), enemyBench: [id('pax'), id('echo')], level: 'easy' }, 1));
  const view = createRenderView(world);
  while (view.arcade()?.phase !== RoundPhase.fight || (view.arcade()?.magic[0] ?? 0) < 2000) step(world, [0, 0]);
  const arcade = (): RenderArcade => { const a = view.arcade(); if (!a) throw new Error('no fight'); return a; };
  const s = world.state;
  const me = arcade().active(0);
  const foe = arcade().active(1);
  s.x[me] = 100;
  s.x[foe] = 100 + gap;
  s.y[foe] = s.y[me] ?? 0;
  if (early > 0) s.arcade[me * ARCADE_E + ArcadeE.elemReadyAt] = arcade().gameTick + early;
  if (stun > 0) s.arcade[me * ARCADE_E + ArcadeE.stunUntil] = arcade().gameTick + stun;
  let frozen = hitStop; // the press edge lands in a hit-stop
  const shown = Object.create(view, { arcade: { value: (): RenderArcade => { const a = arcade(); if (frozen) a.frozen = true; return a; } } }) as RenderView;
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => shown, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0 });
  let casts = 0;
  for (let tick = 0; tick < 40; tick++) {
    const cmd = tick === 0 || tick === again ? Cmd.elemental : 0;
    if (cmd !== 0) fb.noteAction(cmd); // as the Arena does: the press edge is noted before its step
    frozen = false;
    casts += step(world, [cmd, 0]).filter((e) => e.kind === SimEventKind.elementalCast).length;
    fb.checkSuperHold();
  }
  return { casts, lines: show.mock.calls.map((c) => c[0] as unknown) };
}

describe('a Freeze press with no foe to freeze', () => {
  it('says why it did nothing', () => {
    expect(press(900)).toEqual({ casts: 0, lines: [LINE] });
  });

  it('says so for a press made in a hit-stop', () => {
    expect(press(900, true)).toEqual({ casts: 0, lines: [LINE] });
  });

  it.each([false, true])('says so for a press held until the cooldown ends (hit-stop %s)', (hitStop) => {
    expect(press(900, hitStop, 4)).toEqual({ casts: 0, lines: [LINE] });
  });

  it.each([9, 10])('answers a second press made free on tick %i, after a first one lost to a stun', (again) => {
    expect(press(900, false, 0, 9, again)).toEqual({ casts: 0, lines: [LINE] });
  });

  it('says nothing when the Freeze lands', () => {
    expect(press(100)).toEqual({ casts: 1, lines: [] });
  });
});
