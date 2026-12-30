// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchKeyLayout } from '../../game/platform/input/key-layout';
import { helpScreen } from './help';
import { create, type PickInputHandlers } from './pick-input';

afterEach(() => {
  document.body.replaceChildren();
});

describe('Help picker step on an AZERTY keyboard', () => {
  it('names the undo keys as printed, the same physical keys the picker reads', () => {
    let press: ((e: unknown) => void) | undefined;
    watchKeyLayout({ addEventListener: (_t, fn) => { press = fn as (e: unknown) => void; }, navigator: {} }, undefined);
    // The key in the US Q position prints A.
    press?.({ code: 'KeyQ', key: 'a', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false });

    const cancel = vi.fn();
    const handlers: PickInputHandlers = { move: vi.fn(), pick: vi.fn(), cancel, random: vi.fn(), fight: vi.fn(), escape: vi.fn() };
    const off = create(handlers);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'a' }));
    off();
    expect(cancel).toHaveBeenCalledWith(0);

    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const text = root.querySelector('.helpPicker')?.textContent ?? '';
    expect(text).toContain('A on the keyboard (Player 2: O)');
    expect(text).not.toContain('Q on the keyboard');
  });
});
