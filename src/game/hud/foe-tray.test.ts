import { describe, expect, it } from 'vitest';
import type { RenderActionBar } from '@core/index';
import { FOE_COOLING_COLOR, FOE_LABEL_ALPHA, FOE_LABEL_COLOR, FOE_OK_COLOR, FOE_TRAY_ALPHA, foeChipText, foeChips, foeSegments } from './foe-tray';

const bar = (tick: number, ready: number): RenderActionBar =>
  ({ tick, abilities: [{ sprite: 'fireball', readyTick: ready, cooldownTicks: 100 }], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 0, trap: undefined, elemental: undefined });
const ar = (id: number, dash: number) => ({ active: () => id, dashIn: () => dash });

describe('foe cooldown tray', () => {
  it('reads ready and seconds left from the foe bar and Dash', () => {
    const chips = foeChips(bar(100, 220), ar(3, 0));
    expect(chips.at(-1)).toEqual({ name: 'Dash', left: 0 });
    expect(chips[0]?.left).toBe(120);
  });
  it('formats cooldowns as name plus whole seconds (rounded up) and ready as ok', () => {
    expect(foeChipText({ name: 'X', left: 120 })).toBe('X 3s');
    expect(foeChipText({ name: 'X', left: 121 })).toBe('X 3s');
    expect(foeChipText({ name: 'X', left: 1 })).toBe('X 1s');
    expect(foeChipText({ name: 'X', left: 0 })).toBe('X ok');
  });
  it('has no Dash time without an active hero and hides with no bar', () => {
    expect(foeChips(bar(0, 0), ar(-1, 40)).at(-1)?.left).toBe(0);
    expect(foeSegments(foeChips(undefined, ar(1, 0)))).toEqual([]);
  });
  it('colours the label dim, ready entries green and cooling entries amber, with no Super segment', () => {
    const segs = foeSegments([{ name: 'A', left: 100 }, { name: 'Dash', left: 0 }]);
    expect(segs).toEqual([
      { text: 'FOE', color: FOE_LABEL_COLOR, alpha: FOE_TRAY_ALPHA * FOE_LABEL_ALPHA },
      { text: 'A 2s', color: FOE_COOLING_COLOR, alpha: FOE_TRAY_ALPHA },
      { text: 'Dash ok', color: FOE_OK_COLOR, alpha: FOE_TRAY_ALPHA },
    ]);
    expect(segs.some((s) => s.text.includes('Super'))).toBe(false);
  });
  it('goes white in high contrast', () => {
    expect(foeSegments([{ name: 'A', left: 0 }], true).length).toBeGreaterThan(0);
    expect(foeSegments([{ name: 'A', left: 0 }], true).every((s) => s.color === '#ffffff')).toBe(true);
  });
});
