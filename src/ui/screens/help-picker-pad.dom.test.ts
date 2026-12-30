// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { helpScreen } from './help';
import { create, type PickInputHandlers } from './pick-input';

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('Help picker steps name the pad buttons the picker reads', () => {
  it('Y picks a random hero and Start presses Fight!, and Help says so', () => {
    const down = new Set<number>();
    const pad = (): unknown => ({
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.has(i) })),
    });
    vi.stubGlobal('navigator', { getGamepads: () => [pad()] });
    let frame: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
      frame = f;
      return 1;
    });
    const random = vi.fn();
    const fight = vi.fn();
    const handlers: PickInputHandlers = { move: vi.fn(), pick: vi.fn(), cancel: vi.fn(), random, fight, escape: vi.fn() };
    const off = create(handlers);
    down.add(3);
    frame?.(0);
    expect(random).toHaveBeenCalledWith(0);
    down.clear();
    down.add(9);
    frame?.(0);
    off();
    expect(fight).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();

    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const text = root.querySelector('.helpPicker')?.textContent ?? '';
    expect(text).toContain('Y on a gamepad picks a random hero');
    expect(text).toContain('Start presses Fight!');
  });
});
