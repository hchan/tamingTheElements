import { afterEach, describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { commandFromHeld } from '../../game/input/key-map';
import { DEFAULT_BINDINGS, rebind, setBindings, type Bindings } from '../../game/platform/input/bindings';
import { helpScreen } from './help';

/** Help's Player 1 table against the keys a fight really reads. */
const inputOf = (action: string): string => {
  const table = document.querySelector('.helpControlsTable');
  const row = [...(table?.querySelectorAll('tbody tr') ?? [])].find((r) => r.querySelector('th')?.textContent === action);
  return row?.querySelector('td')?.textContent ?? '';
};

describe('Help lists every key a fight reads', () => {
  let close = (): void => undefined;

  const open = (b: Bindings): void => {
    setBindings(b);
    const host = document.body.appendChild(document.createElement('div'));
    const screen = helpScreen();
    screen.mount(host);
    close = () => {
      screen.unmount();
      host.remove();
    };
  };

  afterEach(() => {
    close();
    setBindings(DEFAULT_BINDINGS);
  });

  it('names the extra Cleanse key, which Cleanses in a fight', () => {
    expect(commandFromHeld(DEFAULT_BINDINGS, new Set(['Backslash']), false, true)).toBe(Cmd.cleanse);
    open(DEFAULT_BINDINGS);
    expect(inputOf('Cleanse')).toBe('= (equals) or \\ (backslash)');
  });

  it('follows a rebind of the extra Cleanse key', () => {
    open(rebind(DEFAULT_BINDINGS, 'slot5', ['KeyP']));
    expect(inputOf('Cleanse')).toBe('= (equals) or P');
  });

  it('names Escape, which pauses a fight, beside Shift-P', () => {
    open(DEFAULT_BINDINGS);
    const rows = [...document.querySelectorAll('.helpControlsTable tbody tr')].map((r) => r.textContent);
    expect(rows).toContain('Pause (in a fight)Escape or Shift-P');
  });
});
