import { describe, expect, it } from 'vitest';
import { captureNotice, snagKeyLabel } from './objectives';

describe('snagKeyLabel', () => {
  it('uses the first bound key', () => {
    expect(snagKeyLabel(['KeyC'])).toBe('C');
    expect(snagKeyLabel(['KeyV', 'KeyC'])).toBe('V');
  });

  it('does not claim C when the Snag key is unbound', () => {
    const label = snagKeyLabel([]);
    expect(label).not.toBe('C');
    expect(label).toContain('unbound');
    expect(label).not.toMatch(/capture|classic|arcade/i);
    expect(captureNotice(2, label)?.text).toContain('the Snag key (unbound)');
  });
});
