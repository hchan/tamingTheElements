// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { decideKeysMovedNote } from '../../game/platform/input/keys-moved-note';
import { helpScreen } from './help';

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

function mountHelp(): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  helpScreen().mount(root);
  return root;
}

// Enter toggles a section only when its <summary> itself holds focus (the browser's own activation); a focused heading inside it does nothing.
describe('Help: after a jump, Enter opens and closes the section', () => {
  it('every Jump to button leaves focus on its section summary, still a Tab stop', () => {
    const root = mountHelp();
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('nav.helpJump button')];
    expect(buttons).toHaveLength(7);
    for (const b of buttons) {
      b.click();
      const summary = document.getElementById(b.dataset['target'] ?? '')?.closest('summary');
      expect(summary, b.textContent ?? '').toBeTruthy();
      expect(document.activeElement, b.textContent ?? '').toBe(summary);
      expect(summary?.getAttribute('tabindex')).toBeNull();
    }
  });

  it('Got it on the moved-keys note parks focus on the How to fight summary', () => {
    decideKeysMovedNote({ slot3: ['Digit3'] });
    const root = mountHelp();
    root.querySelector<HTMLButtonElement>('.helpKeysMovedOk')?.click();
    expect(document.activeElement).toBe(document.getElementById('helpLessonsHeading')?.closest('summary'));
  });
});
