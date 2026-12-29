import { describe, expect, it } from 'vitest';
import { cinematicKeyAction } from './keys';

describe('cinematicKeyAction', () => {
  it.each(['Escape', 'Enter', 'NumpadEnter'])('%s skips', (code) => {
    expect(cinematicKeyAction({ code, repeat: false })).toBe('skip');
  });
  it('other keys advance', () => {
    expect(cinematicKeyAction({ code: 'Space', repeat: false })).toBe('advance');
    expect(cinematicKeyAction({ code: 'KeyA', repeat: false })).toBe('advance');
  });
  it.each(['Escape', 'Enter', 'Space'])('auto-repeat of %s does nothing', (code) => {
    expect(cinematicKeyAction({ code, repeat: true })).toBe('none');
  });
});

describe('cinematic keys and browser shortcuts', () => {
  it.each(['ShiftLeft', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock', 'Tab', 'PrintScreen', 'ContextMenu', 'F5', 'F11', 'F12', 'AudioVolumeUp', 'MediaPlayPause'])('%s alone does not move the story on', (code) => {
    expect(cinematicKeyAction({ code, repeat: false })).toBe('none');
  });

  it('a key pressed with Ctrl, Command or Alt does not move the story on', () => {
    for (const mod of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(cinematicKeyAction({ code: 'KeyC', repeat: false, ...mod })).toBe('none');
      expect(cinematicKeyAction({ code: 'Enter', repeat: false, ...mod })).toBe('none');
    }
  });
});
