import { describe, expect, it } from 'vitest';
import { hex, rgbaCss, rgbCsv } from './color-css';

describe('color-css', () => {
  it('hex pins the exact format and pads to six digits', () => {
    expect(hex(0x00ff0a)).toBe('#00ff0a');
    expect(hex(0xd9b24c)).toBe('#d9b24c');
    expect(hex(0)).toBe('#000000');
    expect(hex(0xffffff)).toBe('#ffffff');
  });
  it('hex masks to 24 bits and treats non-finite as 0', () => {
    expect(hex(0x1000000)).toBe('#000000');
    expect(hex(0x1abcdef)).toBe('#abcdef');
    expect(hex(-1)).toBe('#ffffff');
    expect(hex(Number.NaN)).toBe('#000000');
    expect(hex(Number.POSITIVE_INFINITY)).toBe('#000000');
    expect(hex(0x123456)).toBe('#123456');
  });
  it('rgbCsv pins the exact format', () => {
    expect(rgbCsv(0x0a0b0c)).toBe('10,11,12');
    expect(rgbCsv(0xffffff)).toBe('255,255,255');
  });
  it('rgbaCss pins the exact format', () => {
    expect(rgbaCss(0xff8000, 0.18)).toBe('rgba(255,128,0,0.18)');
    expect(rgbaCss(0, 0)).toBe('rgba(0,0,0,0)');
    expect(rgbaCss(0xffffff, 1)).toBe('rgba(255,255,255,1)');
  });
});
