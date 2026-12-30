// @vitest-environment happy-dom
/** Key Bindings, Help and the Guide name the Assist key and the fighting-game layout by what this keyboard prints (Dvorak). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { watchKeyLayout } from '../../game/platform/input/key-layout';
import { DEFAULT_BINDINGS, resetBindings } from '../../game/platform/input/bindings';
import { commonAbilities } from './guide-data';
import { lessons } from './help-guide';
import { keyBindingsScreen } from './key-bindings';

const DVORAK: Readonly<Record<string, string>> = {
  KeyG: 'i', KeyH: 'd', KeyI: 'c', KeyJ: 'h', KeyK: 't', KeyL: 'n', KeyM: 'm', KeyN: 'b', KeyO: 'r', KeyP: 'l',
  KeyU: 'g', Semicolon: 's', Comma: 'w',
};

const root = document.createElement('div');
document.body.append(root);
const screen = keyBindingsScreen();

beforeAll(() => {
  watchKeyLayout(window, undefined);
  for (const [code, key] of Object.entries(DVORAK)) window.dispatchEvent(new KeyboardEvent('keydown', { code, key }));
  screen.mount(root);
});
afterAll(() => {
  screen.unmount();
  root.remove();
  resetBindings();
});

describe('key names on a Dvorak keyboard', () => {
  it('names the Assist key in the Guide and in Help', () => {
    const card = commonAbilities(DEFAULT_BINDINGS, undefined, false, true).find((c) => c.id === 'assist');
    expect(card?.key).toBe('I / right stick flick');
    expect(lessons().find((l) => l.title === 'Assist')?.text).toContain(': I or a right stick flick');
    expect(lessons(undefined, false).find((l) => l.title === 'Assist')?.text).toContain(': a right stick flick (gamepad)');
  });

  it('names the fighting-game layout keys on its button and status line', () => {
    const preset = document.getElementById('presetFighting') as HTMLButtonElement;
    expect(preset.textContent).toBe('Fighting-game layout (H T N, G C R, B M)');
    preset.click();
    expect(root.querySelector('[role="status"]')?.textContent).toBe(
      'Fighting-game layout applied: attacks on H T N and G C R, Tag on B M, Trap on L, Cleanse on S or W. Reset to defaults brings the number keys back.',
    );
  });

  it('names the Assist key in the note that says it is taken', () => {
    (document.getElementById('bind-dash-0') as HTMLButtonElement).click();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'i' }));
    expect(root.textContent).toContain('I is bound to an action, so I no longer calls your partner');
  });
});
