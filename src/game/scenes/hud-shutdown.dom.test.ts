// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Phaser = { Scene, Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } }, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {}, Display: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('../boot/viewport', async (orig) => ({ ...(await orig<object>()), fitScene: vi.fn() }));

import { Hud } from './Hud';

function mount() {
  const hud = new Hud() as unknown as Record<string, unknown>;
  const fns: { e: string; fn: () => void; once: boolean }[] = [];
  const events = {
    on: (e: string, fn: () => void) => { fns.push({ e, fn, once: false }); },
    once: (e: string, fn: () => void) => { fns.push({ e, fn, once: true }); },
    off: (e: string, fn: () => void) => { const i = fns.findIndex((x) => x.e === e && x.fn === fn); if (i >= 0) fns.splice(i, 1); },
    removeAllListeners: () => { fns.length = 0; },
    emit: (e: string) => {
      for (const l of [...fns].filter((x) => x.e === e)) {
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

  return { hud, events, gfx };
}

describe('Hud shutdown', () => {
  it('runs its teardown without dropping other scene shutdown listeners', () => {
    const { events, gfx } = mount();
    const other = vi.fn();
    events.on('shutdown', other);
    events.emit('shutdown');
    events.emit('shutdown');

    expect(gfx.destroy).toHaveBeenCalled();
    expect(other).toHaveBeenCalledTimes(2);
  });

  it('runs its teardown on destroy alone (game.destroy emits no shutdown)', () => {
    const { events, gfx } = mount();
    (window as unknown as { __TTE__: Record<string, unknown> }).__TTE__ = { hudBars: () => [] };
    events.emit('destroy');
    expect(gfx.destroy).toHaveBeenCalledTimes(2); // gfx and back share one mock: one run = 2 calls
    expect((window as unknown as { __TTE__: Record<string, unknown> }).__TTE__.hudBars).toBeUndefined();
  });

  it('runs its teardown once when shutdown is followed by destroy', () => {
    const { events, gfx } = mount();
    events.emit('shutdown');
    events.emit('destroy');
    expect(gfx.destroy).toHaveBeenCalledTimes(2); // gfx and back share one mock: one run = 2 calls
  });
});
