import { describe, expect, it } from 'vitest';
import { isTabRunTarget } from './keyboard-agent';

const asTarget = (o: object): EventTarget => o as EventTarget;

describe('isTabRunTarget', () => {
  it('accepts a null target', () => {
    expect(isTabRunTarget(null)).toBe(true);
  });

  it('accepts the window (no nodeType)', () => {
    expect(isTabRunTarget(asTarget({}))).toBe(true);
  });

  it('accepts the document (nodeType 9)', () => {
    expect(isTabRunTarget(asTarget({ nodeType: 9 }))).toBe(true);
  });

  it('accepts BODY and CANVAS elements', () => {
    expect(isTabRunTarget(asTarget({ nodeType: 1, tagName: 'BODY' }))).toBe(true);
    expect(isTabRunTarget(asTarget({ nodeType: 1, tagName: 'CANVAS' }))).toBe(true);
  });

  it('rejects controls and dialogs so Tab keeps moving focus', () => {
    for (const tagName of ['BUTTON', 'INPUT', 'DIALOG', 'DIV']) {
      expect(isTabRunTarget(asTarget({ nodeType: 1, tagName }))).toBe(false);
    }
  });
});
