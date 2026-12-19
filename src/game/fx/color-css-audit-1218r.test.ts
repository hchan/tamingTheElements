import { describe, expect, it } from 'vitest';
import { hex, rgbaCss, rgbCsv } from './color-css';

describe('color-css audit', () => {
  it('hex pads to six digits and masks to 24 bits', () => {
    expect(hex(0)).toBe('#000000');
    expect(hex(0xff)).toBe('#0000ff');
    expect(hex(0x123456)).toBe('#123456');
    expect(hex(0x1abcdef)).toBe('#abcdef');
    expect(hex(-1)).toBe('#ffffff');
    expect(hex(NaN)).toBe('#000000');
  });
  it('rgbCsv splits channels and masks each to a byte', () => {
    expect(rgbCsv(0x0a0b0c)).toBe('10,11,12');
    expect(rgbCsv(0xff8001)).toBe('255,128,1');
    expect(rgbCsv(0x1ff0000)).toBe('255,0,0');
    expect(rgbCsv(0x010203)).toBe('1,2,3');
  });
  it('rgbaCss joins channels and alpha', () => {
    expect(rgbaCss(0x0a0b0c, 0.5)).toBe('rgba(10,11,12,0.5)');
    expect(rgbaCss(0xffffff, 1)).toBe('rgba(255,255,255,1)');
  });
});
