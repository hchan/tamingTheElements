import { describe, expect, it } from 'vitest';
import { panelTopOf, setPanelTop } from './panel-top';

describe('panel-top', () => {
  it('returns the fallback until the bar records its top, then the recorded value per scene', () => {
    const a = {};
    const b = {};
    expect(panelTopOf(a, 640)).toBe(640);
    setPanelTop(a, 600);
    expect(panelTopOf(a, 640)).toBe(600);
    expect(panelTopOf(b, 640)).toBe(640);
  });
});
