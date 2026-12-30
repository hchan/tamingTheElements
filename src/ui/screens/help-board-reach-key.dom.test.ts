// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { watchKeyLayout } from '../../game/platform/input/key-layout';
import { helpBoardBody } from './help-board';

describe('Help Board controls on a Dvorak keyboard', () => {
  it('names the reach key as the keyboard prints it', () => {
    let press: ((e: unknown) => void) | undefined;
    watchKeyLayout({ addEventListener: (_t, fn) => { press = fn as (e: unknown) => void; }, navigator: {} }, undefined);
    // The key in the US R position prints P.
    press?.({ code: 'KeyR', key: 'p', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false });
    const text = helpBoardBody().map((n) => n.textContent).join(' ');
    expect(text).toContain('P shows or hides how far');
    expect(text).not.toContain('R shows or hides');
  });
});
