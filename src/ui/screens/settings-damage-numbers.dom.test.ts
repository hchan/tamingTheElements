// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DAMAGE_NUMBERS_KEY } from '../../game/platform/damage-numbers-setting';
import { damageNumbersControl } from './settings-damage-numbers';

const memStore = (init: Record<string, string> = {}): Storage => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as Storage;
};
const box = (root: HTMLElement): HTMLInputElement => {
  const i = root.querySelector<HTMLInputElement>('input[type=checkbox]');
  if (!i) throw new Error('no checkbox');
  return i;
};

describe('damageNumbersControl', () => {
  it('is checked by default and labelled', () => {
    const root = damageNumbersControl(memStore());
    expect(box(root).checked).toBe(true);
    expect(root.textContent).toContain('Show damage numbers');
  });
  it('is unchecked when stored off', () => {
    expect(box(damageNumbersControl(memStore({ [DAMAGE_NUMBERS_KEY]: 'off' }))).checked).toBe(false);
  });
  it('persists the choice immediately', () => {
    const store = memStore();
    const b = box(damageNumbersControl(store));
    b.checked = false;
    b.dispatchEvent(new Event('change'));
    expect(store.getItem(DAMAGE_NUMBERS_KEY)).toBe('off');
    b.checked = true;
    b.dispatchEvent(new Event('change'));
    expect(store.getItem(DAMAGE_NUMBERS_KEY)).toBe('on');
  });
});
