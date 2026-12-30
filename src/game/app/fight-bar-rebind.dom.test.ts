// @vitest-environment happy-dom
/** World Tour and Online fights keep the keys they started with, so their action bar buttons must too. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { setTouchText, touchButtons } from './touch-controls';

describe('action bar after another tab rebinds mid fight', () => {
  it('keeps pressing and naming the key the fight started with', () => {
    setBindings(DEFAULT_BINDINGS);
    const dash = touchButtons(1, [false]).find((b) => b.id === 'arcadeDash');
    if (!dash) throw new Error('no Dash button');
    document.body.append(dash);
    const name = dash.getAttribute('aria-label');
    const sent: string[] = [];
    const onKey = (e: KeyboardEvent): void => { sent.push(e.code); };
    window.addEventListener('keydown', onKey);
    try {
      setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyP'] });
      setTouchText(dash, 'Dash');
      dash.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, cancelable: true }));
      dash.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
      expect(sent).toEqual([DEFAULT_BINDINGS.dash[0]]);
      expect(dash.getAttribute('aria-label')).toBe(name);
    } finally {
      window.removeEventListener('keydown', onKey);
      setBindings(DEFAULT_BINDINGS);
      dash.remove();
    }
  });
});
