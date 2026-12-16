// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { CANVAS_LABEL, labelCanvas } from './canvas-label';

describe('labelCanvas', () => {
  it('sets role img and a plain label', () => {
    const c = document.createElement('canvas');
    labelCanvas(c);
    expect(c.getAttribute('role')).toBe('img');
    expect(c.getAttribute('aria-label')).toBe(CANVAS_LABEL);
    expect(CANVAS_LABEL).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('ignores a missing canvas', () => {
    expect(() => {
      labelCanvas(undefined);
    }).not.toThrow();
  });
});
