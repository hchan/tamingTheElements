import { describe, expect, it } from 'vitest';
import type { RenderActionBar } from '@core/index';
import { METER_BAR, METER_BARS } from '@core/index';
import { foeChipText, foeChips, foeLine, foeSuperText } from './foe-tray';

const bar = (tick: number, ready: number): RenderActionBar =>
  ({ tick, abilities: [{ sprite: 'fireball', readyTick: ready, cooldownTicks: 100 }], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 0, trap: undefined, elemental: undefined });
const ar = (id: number, dash: number) => ({ active: () => id, dashIn: () => dash });

describe('foe cooldown tray', () => {
  it('reads ready and seconds left from the foe bar and Dash', () => {
    const chips = foeChips(bar(100, 220), ar(3, 0));
    expect(chips.at(-1)).toEqual({ name: 'Dash', left: 0 });
    expect(chips[0]?.left).toBe(120);
    expect(foeChipText({ name: 'X', left: 120 })).toBe('X 3s');
    expect(foeChipText({ name: 'X', left: 1 })).toBe('X 1s');
    expect(foeChipText({ name: 'X', left: 0 })).toBe('X ok');
  });
  it('has no Dash time without an active hero and hides with no bar', () => {
    expect(foeChips(bar(0, 0), ar(-1, 40)).at(-1)?.left).toBe(0);
    expect(foeLine(foeChips(undefined, ar(1, 0)), 0)).toBe('');
  });
  it('words Super as ok when the meter is full, else as the meter label', () => {
    expect(foeSuperText(METER_BAR * METER_BARS)).toBe('Super ok');
    expect(foeSuperText(0)).toBe('Super 0%');
    expect(foeLine([{ name: 'Dash', left: 0 }], 0)).toBe('FOE  Dash ok  Super 0%');
  });
});
