// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { trainingPanel } from './training-panel-view';

const btn = (root: HTMLElement, id: string): HTMLButtonElement => {
  const b = root.querySelector<HTMLButtonElement>(`[data-row=${id}]`);
  if (!b) throw new Error(`no row ${id}`);
  return b;
};

function make() {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange, onReset });
  return { p, onChange, onReset };
}

describe('trainingPanel', () => {
  it('renders reset, infinite meter and dummy rows from the model', () => {
    const { p } = make();
    expect([...p.root.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Reset position',
      'Infinite meter: Off',
      'Dummy: Stand',
      'Hitboxes: Off',
      'Input display: On',
    ]);
  });
  it('toggle flips state, label and aria-pressed', () => {
    const { p, onChange } = make();
    btn(p.root, 'infiniteMeter').click();
    expect(p.state().infiniteMeter).toBe(true);
    expect(btn(p.root, 'infiniteMeter').textContent).toBe('Infinite meter: On');
    expect(btn(p.root, 'infiniteMeter').getAttribute('aria-pressed')).toBe('true');
    expect(onChange).toHaveBeenCalledOnce();
  });
  it('dummy row cycles modes', () => {
    const { p } = make();
    btn(p.root, 'dummyMode').click();
    expect(p.state().dummyMode).toBe('guard');
    expect(btn(p.root, 'dummyMode').textContent).toBe('Dummy: Guard');
  });
  it('reset calls onReset without changing state', () => {
    const { p, onChange, onReset } = make();
    btn(p.root, 'reset').click();
    expect(onReset).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    expect(p.state()).toBe(DEFAULT_TRAINING_PANEL);
  });
  it('shows the combo readout line', () => {
    const { p } = make();
    expect(btn(p.root, 'combo').textContent).toBe('Combo: none');
    p.setCombo({ hits: 3, damage: 20.6 });
    expect(btn(p.root, 'combo').textContent).toBe('Combo: 3 hits, 21 damage');
  });
  it('shows no banned player words', () => {
    const { p } = make();
    expect(p.root.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
