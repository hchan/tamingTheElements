// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { tourKeysDesktop } from '../../game/app/tour-controls';
import { commandFromHeld } from '../../game/input/key-map';
import { DEFAULT_BINDINGS, rebind, setBindings } from '../../game/platform/input/bindings';
import { change, mount, sel } from './arcade-versus-kit';

// Key Bindings can leave Cleanse or Run with no key of its own while another key still does it: the hints name that key.

/** = goes to Dash and ` to Guard, so Cleanse and Run have no key left. */
const taken = rebind(rebind(DEFAULT_BINDINGS, 'dash', ['KeyE', 'Equal']), 'guard', ['KeyQ', 'Backquote']);

afterEach(() => {
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
});

function p1Sheet(): Record<string, string> {
  mount();
  change(sel('arcadeMode'), 'local');
  return Object.fromEntries(
    [...document.querySelectorAll('#arcadeLocalHelp .vsKeysPlayer:first-child .vsKeyList > div')].map((row) => [
      row.querySelector('dt')?.textContent ?? '',
      row.querySelector('dd')?.textContent ?? '',
    ]),
  );
}

describe('hints when Cleanse and Run lost their own keys', () => {
  it('the extra Cleanse key still cleanses', () => {
    expect(taken.cleanse).toEqual([]);
    expect(taken.run).toEqual([]);
    expect(commandFromHeld(taken, new Set(['Backslash']), false, true) & Cmd.swap3).toBe(Cmd.swap3);
  });

  it('the two-player key sheet names the extra Cleanse key and Tab', () => {
    setBindings(taken);
    expect(p1Sheet()).toMatchObject({ Cleanse: '\\', Run: 'Tab' });
  });

  it('the two-player key sheet says unbound only when nothing cleanses', () => {
    setBindings(rebind(taken, 'super', ['KeyX', 'Backslash']));
    expect(p1Sheet()).toMatchObject({ Cleanse: 'unbound' });
  });

  it('the World Tour stage card shows Tab alone for Run', () => {
    const run = tourKeysDesktop(taken, 'fiara', true).flat().find((c) => c.action === 'Run');
    expect(run?.keys).toEqual(['Tab']);
  });
});
