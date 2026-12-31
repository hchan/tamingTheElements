import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPadDeadzone, setPadOverrides, PAD_DEADZONE_DEFAULT } from '../../game/platform/input/pad-bindings';
import { PAD_DEADZONE_ID, RESET_PAD_BINDINGS_ID, padBindingsSection } from './pad-bindings-section';

const NOTE = 'Not saved: it applies this session only.';

const full = (): void => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
  });
};

function mount(): { words: () => string; press: (id: string) => void; slide: (v: string) => void } {
  const section = padBindingsSection();
  document.body.append(section.node);
  return {
    words: () => section.node.querySelector('[role="status"]')?.textContent ?? '',
    press: (id) => { document.getElementById(id)?.click(); },
    slide: (v) => {
      const dz = document.getElementById(PAD_DEADZONE_ID) as HTMLInputElement;
      dz.value = v;
      dz.dispatchEvent(new Event('input'));
    },
  };
}

describe('gamepad choices that storage refuses are said to be unsaved', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setPadOverrides({});
    setPadDeadzone(PAD_DEADZONE_DEFAULT);
    localStorage.clear();
    document.body.replaceChildren();
  });

  it('says so after resetting the buttons', () => {
    full();
    const s = mount();
    s.press(RESET_PAD_BINDINGS_ID);
    expect(s.words()).toContain(NOTE);
  });

  it('says so after a new button is pressed', () => {
    vi.useFakeTimers();
    try {
      let down = false;
      vi.stubGlobal('navigator', {
        getGamepads: () => [{ buttons: [{ pressed: false, value: 0 }, { pressed: down, value: down ? 1 : 0 }] }],
      });
      full();
      const s = mount();
      document.querySelector<HTMLElement>('button[id^="pad-"]')?.click();
      down = true;
      vi.advanceTimersByTime(200);
      expect(s.words()).toContain(' is now ');
      expect(s.words()).toContain(NOTE);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says so once while the deadzone slider moves, and takes it back when a write lands', () => {
    full();
    const s = mount();
    s.slide('0.5');
    s.slide('0.55');
    expect(s.words()).toBe(NOTE);
    vi.unstubAllGlobals();
    s.slide('0.6');
    expect(s.words()).toBe('');
  });

  it('says so after resetting the deadzone', () => {
    full();
    const s = mount();
    s.press('resetPadDeadzone');
    expect(s.words()).toContain('Stick deadzone reset to');
    expect(s.words()).toContain(NOTE);
  });

  it('says nothing of the kind when the write lands', () => {
    const s = mount();
    s.press(RESET_PAD_BINDINGS_ID);
    s.slide('0.5');
    expect(s.words()).not.toContain('Not saved');
  });
});
