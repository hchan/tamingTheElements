// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readOsPrefs } from './prefs';
import { DEFAULT_TOUCH_LAYOUT, applyTouchLayout } from './touch-layout';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('window without matchMedia', () => {
  it('readOsPrefs falls back to no preferences instead of throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    Object.defineProperty(window, 'matchMedia', { value: undefined, configurable: true, writable: true });
    expect(readOsPrefs()).toEqual({ reduceMotion: false, highContrast: false });
  });

  it('applyTouchLayout falls back to compact instead of throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    Object.defineProperty(window, 'matchMedia', { value: undefined, configurable: true, writable: true });
    const el = document.createElement('html');
    applyTouchLayout(DEFAULT_TOUCH_LAYOUT, el);
    expect(el.dataset['touchSize']).toBe('compact');
  });
});
