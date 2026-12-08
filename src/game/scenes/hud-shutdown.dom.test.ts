// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Phaser = { Scene, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {}, Display: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('../boot/viewport', async (orig) => ({ ...(await orig<object>()), fitScene: vi.fn() }));

import { Hud } from './Hud';

describe('Hud shutdown', () => {
  it('runs its teardown without dropping other scene shutdown listeners', () => {
    const hud = new Hud() as unknown as Record<string, unknown>;
    const fns: { fn: () => void; once: boolean }[] = [];
    const events = {
      on: (_e: string, fn: () => void) => { fns.push({ fn, once: false }); },
      once: (_e: string, fn: () => void) => { fns.push({ fn, once: true }); },
      removeAllListeners: () => { fns.length = 0; },
      emit: (e: string) => {
        for (const l of e === 'shutdown' ? [...fns] : []) {
          if (l.once) fns.splice(fns.indexOf(l), 1);
          l.fn();
        }
      },
    };
    const gfx = { setDepth: () => gfx, destroy: vi.fn() };
    hud.events = events;
    hud.add = { graphics: () => gfx };
    for (const k of ['chrome', 'portraitView', 'lifeRow', 'classicRow', 'statusChips', 'numbers', 'combo', 'bars']) {
      const real = hud[k] as Record<string, unknown>;
      for (const m of ['create', 'createLabels', 'drawScrim', 'destroy', 'reset']) if (typeof real[m] === 'function') real[m] = vi.fn();
    }
    hud.refreshPrefs = vi.fn();
    (hud.create as () => void).call(hud);

    const other = vi.fn();
    events.on('shutdown', other);
    events.emit('shutdown');
    events.emit('shutdown');

    expect(gfx.destroy).toHaveBeenCalled();
    expect(other).toHaveBeenCalledTimes(2);
  });
});
