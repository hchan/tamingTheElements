// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PAD_BINDINGS_KEY,
  PAD_DEADZONE_KEY,
  getPadDeadzone,
  getPadOverrides,
  setPadDeadzone,
  setPadOverrides,
} from '../../game/platform/input/pad-bindings';
import { padClaimed } from '../../game/platform/input/pad-owner';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import {
  PAD_BINDINGS_HEADING_ID,
  PAD_DEADZONE_ID,
  RESET_PAD_BINDINGS_ID,
  padBindingsSection,
} from './pad-bindings-section';
import type { Screen } from './screen';

let screen: Screen | undefined;
let root: HTMLElement;
let down: number[] = [];

beforeEach(async () => {
  vi.useFakeTimers();
  localStorage.clear();
  setPadOverrides({});
  setPadDeadzone(0.4);
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [
      { buttons: Array.from({ length: 20 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) },
    ],
  });
  root = document.createElement('div');
  document.body.append(root);
  screen = keyBindingsScreen();
  screen.mount(root);
  await vi.dynamicImportSettled();
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setPadOverrides({});
  vi.useRealTimers();
});

const status = (): string => root.querySelector('.padBindings [role="status"]')?.textContent ?? '';
const tick = (): void => void vi.advanceTimersByTime(60);

describe('gamepad bindings section', () => {
  it('says what Y and RB do in a Garrison fight, where they are not Trap and Dash', () => {
    for (const [id, name, note] of [
      ['capture', 'Trap', 'Snag in a Garrison fight'],
      ['swap2', 'Dash', 'Tag 2 in a Garrison fight'],
    ] as const) {
      const button = btn(`pad-${id}`);
      const header = button.closest('tr')?.querySelector('th');
      expect(header?.firstChild?.textContent).toBe(name);
      const described = document.getElementById(button.getAttribute('aria-describedby') ?? '');
      expect(described?.textContent).toBe(note);
      expect(header?.contains(described)).toBe(true);
    }
    expect(btn('pad-primary').getAttribute('aria-describedby')).toBeNull();
    expect(btn('pad-primary').closest('tr')?.querySelector('th small')).toBeNull();
  });

  it('the Fixed keys pause row names the gamepad button Pause is on now', () => {
    const pauseRow = (): string =>
      [...root.querySelectorAll('tr')].find((tr) => tr.querySelector('th')?.textContent === 'Toggle Pause')?.textContent ?? '';
    expect(pauseRow()).toContain('GAMEPAD START');
    btn('pad-pause').click();
    down = [8];
    tick();
    expect(pauseRow()).toContain('GAMEPAD BACK');
    btn(RESET_PAD_BINDINGS_ID).click();
    expect(pauseRow()).toContain('GAMEPAD START');
  });

  it('lists every action with the button in words and a descriptive aria-label', () => {
    expect(root.querySelector('.padBindings h2')?.textContent).toBe('Gamepad buttons');
    expect(btn('pad-primary').textContent).toBe('A');
    expect(btn('pad-pause').textContent).toBe('Start');
    expect(btn('pad-up').getAttribute('aria-label')).toBe(
      'Move Up, gamepad button: D-pad Up. Activate to change.',
    );
  });

  it('switching capture to a second action restores the first button', () => {
    btn('pad-primary').click();
    btn('pad-pause').click();
    expect(btn('pad-primary').textContent).toBe('A');
    expect(btn('pad-primary').classList.contains('keyCapturing')).toBe(false);
    expect(btn('pad-pause').textContent).toBe('Press a button...');
    expect(btn('pad-pause').classList.contains('keyCapturing')).toBe(true);
  });

  it('keeps the keyboard on the button that was pressed when the capture moves to it', () => {
    for (const id of ['pad-primary', 'pad-pause', 'pad-pause']) {
      btn(id).focus();
      btn(id).click();
      expect(document.activeElement).toBe(btn(id));
    }
  });

  it('keeps the pad from the menu keys while it waits for a button', () => {
    btn('pad-primary').click();
    expect(padClaimed()).toBe(true);
    down = [18];
    tick();
    expect(padClaimed()).toBe(false);
  });

  it('captures the next pad button, announces it, persists and refocuses', () => {
    btn('pad-primary').click();
    expect(btn('pad-primary').textContent).toBe('Press a button...');
    expect(status()).toContain('Press the new gamepad button for Primary Ability');
    down = [18];
    tick();
    expect(status()).toBe('Primary Ability is now Button 18.');
    expect(btn('pad-primary').textContent).toBe('Button 18');
    expect(document.activeElement?.id).toBe('pad-primary');
    expect(getPadOverrides()).toEqual({ primary: 18 });
    expect(JSON.parse(localStorage.getItem(PAD_BINDINGS_KEY) ?? '{}')).toEqual({ primary: 18 });
  });

  it('ignores a button already held when capture starts until it is released', () => {
    down = [0];
    btn('pad-secondary').click();
    tick();
    expect(btn('pad-secondary').textContent).toBe('Press a button...');
    down = [];
    tick();
    down = [0];
    tick();
    expect(status()).toContain('Secondary Ability is now A; Primary Ability took its old button.');
    expect(btn('pad-primary').textContent).toBe('B');
  });

  it('says so when no gamepad is connected', () => {
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [null] });
    btn('pad-primary').click();
    expect(status()).toContain('No gamepad detected');
  });

  it('Escape cancels without changes and Tab leaves capture mode', () => {
    btn('pad-primary').click();
    expect(press('Escape').defaultPrevented).toBe(true);
    expect(status()).toBe('Cancelled.');
    expect(getPadOverrides()).toEqual({});
    down = [18];
    tick();
    expect(getPadOverrides()).toEqual({});
    down = [];
    btn('pad-primary').click();
    expect(press('Tab').defaultPrevented).toBe(false);
    down = [18];
    tick();
    expect(getPadOverrides()).toEqual({});
    expect(btn('pad-primary').textContent).toBe('A');
  });

  it('Tab out of capture keeps focus on the rebuilt button', () => {
    btn('pad-primary').click();
    press('Tab');
    expect(document.activeElement?.id).toBe('pad-primary');
  });

  it('resets to the defaults', () => {
    btn('pad-primary').click();
    down = [18];
    tick();
    btn(RESET_PAD_BINDINGS_ID).click();
    expect(status()).toBe('Gamepad buttons reset to defaults.');
    expect(btn('pad-primary').textContent).toBe('A');
    expect(getPadOverrides()).toEqual({});
  });

  it('the deadzone slider updates and stores the value, and reset restores 40 percent', () => {
    const dz = document.getElementById(PAD_DEADZONE_ID) as HTMLInputElement;
    expect(dz.value).toBe('0.4');
    dz.value = '0.65';
    dz.dispatchEvent(new Event('input', { bubbles: true }));
    expect(getPadDeadzone()).toBe(0.65);
    expect(localStorage.getItem(PAD_DEADZONE_KEY)).toBe('0.65');
    expect(dz.getAttribute('aria-valuetext')).toBe('65 percent');
    btn('resetPadDeadzone').click();
    expect(getPadDeadzone()).toBe(0.4);
    expect(dz.value).toBe('0.4');
    expect(status()).toBe('Stick deadzone reset to 40 percent.');
  });

  it('stops polling on unmount', () => {
    btn('pad-primary').click();
    screen?.unmount();
    screen = undefined;
    down = [18];
    tick();
    expect(getPadOverrides()).toEqual({});
  });

  it('speaks the deadzone as percent on first render and again after reset', () => {
    const dz = document.getElementById(PAD_DEADZONE_ID) as HTMLInputElement;
    expect(dz.getAttribute('aria-valuetext')).toBe('40 percent');
    dz.value = '0.65';
    dz.dispatchEvent(new Event('input', { bubbles: true }));
    btn('resetPadDeadzone').click();
    expect(dz.getAttribute('aria-valuetext')).toBe('40 percent');
    expect(dz.parentElement?.textContent).toContain('40 percent');
  });

  it('an explicit dispose() stops a capture poll without unmounting', () => {
    const section = padBindingsSection();
    document.body.append(section.node);
    const own = section.node.querySelector<HTMLButtonElement>('#pad-primary');
    own?.click();
    expect(own?.textContent).toBe('Press a button...');
    section.dispose();
    down = [18];
    tick();
    expect(getPadOverrides()).toEqual({});
    expect(own?.textContent).toBe('Press a button...');
  });

  it('the section is labelled by its heading', () => {
    const section = padBindingsSection();
    document.body.append(section.node);
    expect(section.node.getAttribute('aria-labelledby')).toBe(PAD_BINDINGS_HEADING_ID);
    expect(document.getElementById(PAD_BINDINGS_HEADING_ID)).not.toBeNull();
    section.dispose();
  });

  it('the deadzone slider is described by its help paragraph', () => {
    const section = padBindingsSection();
    document.body.append(section.node);
    const dz = section.node.querySelector(`#${PAD_DEADZONE_ID}`);
    const hintId = dz?.getAttribute('aria-describedby') ?? '';
    expect(hintId).not.toBe('');
    expect(document.getElementById(hintId)?.textContent).toContain('deadzone');
    section.dispose();
  });
});
