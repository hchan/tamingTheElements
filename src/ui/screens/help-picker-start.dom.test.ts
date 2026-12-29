// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { PICKER_STEPS } from './help-guide';
import { tourPickView } from './tour';

afterEach(() => {
  document.body.replaceChildren();
});

describe('Help "Choosing your heroes" matches the picker', () => {
  it('a full team starts nothing by itself, so Help says which button to press', () => {
    const onStart = vi.fn();
    const races = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
    document.body.append(tourPickView({ races, current: ['sindarosa', 'rokcore', 'lavax'], onStart }));
    expect(onStart).not.toHaveBeenCalled();
    const button = document.getElementById('tourStart') as HTMLButtonElement;
    const help = PICKER_STEPS.join(' ');
    expect(help).not.toMatch(/fight starts once/i);
    expect(help).toContain(button.textContent);
    expect(help).toContain('press Fight!');
  });
});
