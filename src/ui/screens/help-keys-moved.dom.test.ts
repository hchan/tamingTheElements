// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../../game/platform/input/bindings';
import { FIRST_RUN_FLAG, decideKeysMovedNote, keysMovedText } from '../../game/platform/input/keys-moved-note';
import { helpScreen } from './help';

function played(): void {
  localStorage.setItem(FIRST_RUN_FLAG, '1');
}

function mountHelp(): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  helpScreen().mount(root);
  return root;
}

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

describe('keys-moved note', () => {
  it('shows for a save with unversioned bindings, then stays dismissed', () => {
    decideKeysMovedNote({ slot3: ['Digit3'] });
    const root = mountHelp();
    const note = root.querySelector('.helpKeysMoved');
    expect(note?.textContent).toContain('Trap 3');
    expect(note?.textContent).toContain('Tag 9');
    expect(note?.textContent).not.toMatch(/\b(Classic|Arcade|ruleset|Capture)\b/i);
    root.querySelector<HTMLButtonElement>('.helpKeysMovedOk')?.click();
    expect(root.querySelector('.helpKeysMoved')).toBeNull();
    played();
    decideKeysMovedNote({ slot3: ['Digit3'] });
    document.body.replaceChildren();
    expect(mountHelp().querySelector('.helpKeysMoved')).toBeNull();
  });

  it('Got it moves focus to the lessons section, not body', () => {
    decideKeysMovedNote({ slot3: ['Digit3'] });
    const root = mountHelp();
    const ok = root.querySelector<HTMLButtonElement>('.helpKeysMovedOk');
    ok?.focus();
    ok?.click();
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(document.getElementById('helpLessonsHeading')?.closest('summary'));
    expect(localStorage.getItem('tte.keysMovedNote')).toBe('done');
  });

  it('shows for a returning player on the defaults', () => {
    played();
    decideKeysMovedNote(undefined);
    expect(mountHelp().querySelector('.helpKeysMoved')).not.toBeNull();
  });

  it('never shows for a brand-new player, even after playing', () => {
    decideKeysMovedNote(undefined);
    played();
    decideKeysMovedNote(undefined);
    expect(mountHelp().querySelector('.helpKeysMoved')).toBeNull();
  });

  it('does not treat a versioned save as migrated', () => {
    decideKeysMovedNote({ _v: ['2'] });
    expect(mountHelp().querySelector('.helpKeysMoved')).toBeNull();
  });

  it('text names the action row from the bindings', () => {
    expect(keysMovedText(DEFAULT_BINDINGS)).toBe('The number keys moved: Trap 3, Weather 4, Super 5, Guard 6, Dash 7, Charge 8, Tag 9, Tag 2 0.');
  });
});
