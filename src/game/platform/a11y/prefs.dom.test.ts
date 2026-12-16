// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { applyPrefsToDocument } from './prefs';

describe('applyPrefsToDocument', () => {
  it.each([true, false])('writes data-reduce-motion for reduceMotion=%s', (value) => {
    const root = document.createElement('html');
    applyPrefsToDocument({ reduceMotion: value, highContrast: !value }, root);
    expect(root.getAttribute('data-reduce-motion')).toBe(String(value));
  });

  it.each([true, false])('writes data-high-contrast for highContrast=%s', (value) => {
    const root = document.createElement('html');
    applyPrefsToDocument({ reduceMotion: !value, highContrast: value }, root);
    expect(root.getAttribute('data-high-contrast')).toBe(String(value));
  });

  it('a second call overwrites the first', () => {
    const root = document.createElement('html');
    applyPrefsToDocument({ reduceMotion: true, highContrast: true }, root);
    applyPrefsToDocument({ reduceMotion: false, highContrast: false }, root);
    expect(root.getAttribute('data-reduce-motion')).toBe('false');
    expect(root.getAttribute('data-high-contrast')).toBe('false');
  });
});
