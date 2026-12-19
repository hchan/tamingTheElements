import { describe, it, expect } from 'vitest';
import { SERIF_FONT } from './fx-font';

describe('SERIF_FONT', () => {
  it('is a CSS font stack that starts with Georgia and ends on the generic serif fallback', () => {
    const families = SERIF_FONT.split(',').map((f) => f.trim());
    expect(families[0]).toBe('Georgia');
    expect(families).toContain('"Times New Roman"');
    expect(families[families.length - 1]).toBe('serif');
  });
});
