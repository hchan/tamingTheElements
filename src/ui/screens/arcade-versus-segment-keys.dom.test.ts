// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { mount, sel } from './arcade-versus-kit';

afterEach(() => {
  document.body.replaceChildren();
});

/** The Team radio group (values 1, 2, 3) over the real #arcadeSize select. */
const teamGroup = (): HTMLElement => document.querySelector('[role="radiogroup"]:has([data-value="3"])') as HTMLElement;
const press = (key: string): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  teamGroup().dispatchEvent(e);
  return e;
};
const checked = (): string => sel('arcadeSize').value;

describe('segmented radio-group keys', () => {
  it('ArrowRight/ArrowDown move forward and ArrowLeft/ArrowUp move back, updating the select', () => {
    mount(undefined, { size: '2' });
    press('ArrowRight');
    expect(checked()).toBe('3');
    press('ArrowLeft');
    expect(checked()).toBe('2');
    press('ArrowDown');
    expect(checked()).toBe('3');
    press('ArrowUp');
    expect(checked()).toBe('2');
  });

  it('Home jumps to the first option and End to the last', () => {
    mount(undefined, { size: '2' });
    press('End');
    expect(checked()).toBe('3');
    press('Home');
    expect(checked()).toBe('1');
  });

  it('wraps around at both ends', () => {
    mount(undefined, { size: '3' });
    press('ArrowRight');
    expect(checked()).toBe('1');
    press('ArrowLeft');
    expect(checked()).toBe('3');
  });

  it('does nothing when the select is disabled, and ignores unrelated keys', () => {
    mount(undefined, { size: '2' });
    const other = press('a');
    expect(other.defaultPrevented).toBe(false);
    expect(checked()).toBe('2');
    const handled = press('ArrowRight');
    expect(handled.defaultPrevented).toBe(true);
    sel('arcadeSize').value = '2';
    sel('arcadeSize').disabled = true;
    const blocked = press('ArrowRight');
    expect(blocked.defaultPrevented).toBe(false);
    expect(checked()).toBe('2');
  });

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)('ignores navigation keys while %s is held', (mod) => {
    mount(undefined, { size: '2' });
    const focused = teamGroup().querySelector('[data-value="2"]') as HTMLElement;
    focused.focus();
    for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, [mod]: true });
      focused.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
      expect(checked()).toBe('2');
      expect(document.activeElement).toBe(focused);
    }
  });
});
