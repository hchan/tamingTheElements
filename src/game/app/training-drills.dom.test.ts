import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { DRILLS } from './training-drills';
import { trainingPanel } from './training-panel-view';

describe('training panel drill row', () => {
  const base = { initial: DEFAULT_TRAINING_PANEL, onChange: () => undefined, onReset: () => undefined };

  it('has no drill rows without the callback', () => {
    const p = trainingPanel(base);
    expect(p.root.querySelector('[data-row=drillCycle]')).toBeNull();
  });

  it('shows status, cycles on click and updates the status', () => {
    const cycle = vi.fn();
    const p = trainingPanel({ ...base, onDrillCycle: cycle });
    const status = (): string => p.root.querySelector('[data-row=drillStatus]')?.textContent ?? '';
    expect(status()).toBe('Drill: off');
    p.root.querySelector<HTMLButtonElement>('[data-row=drillCycle]')?.click();
    expect(cycle).toHaveBeenCalledTimes(1);
    p.setDrill({ drill: DRILLS[2], best: 1, clears: 0 });
    expect(status()).toBe('Break the guard: best 1 hit of 2, cleared 0x');
  });
});
