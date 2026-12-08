import { describe, expect, it } from 'vitest';
import { hex, rgbaCss, rgbCsv } from './color-css';

describe('color-css', () => {
  it('pins the exact output formats', () => {
    expect(hex(0x00ff0a)).toBe('#00ff0a');
    expect(hex(0xd9b24c)).toBe('#d9b24c');
    expect(rgbCsv(0x0a0b0c)).toBe('10,11,12');
    expect(rgbaCss(0xff8000, 0.18)).toBe('rgba(255,128,0,0.18)');
    expect(rgbaCss(0, 0)).toBe('rgba(0,0,0,0)');
  });
});
