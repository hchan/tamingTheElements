import { describe, expect, it } from 'vitest';
import { CHAT_CAP_MILLI, CHAT_COST_MILLI, chatRefill, chatRetryAfterSec, validateChatText } from './chat-rules';

const v = (a: number[]): boolean => validateChatText(Uint8Array.from(a), 0, a.length);

describe('chatRefill exact', () => {
  it('adds elapsed ms as milli-tokens and moves the clock', () => {
    expect(chatRefill({ tokens: 100, atMs: 1000 }, 1250)).toEqual({ tokens: 350, atMs: 1250 });
  });
  it('caps at the burst', () => {
    expect(chatRefill({ tokens: 2900, atMs: 0 }, 500)).toEqual({ tokens: CHAT_CAP_MILLI, atMs: 500 });
    expect(chatRefill({ tokens: 2900, atMs: 0 }, 100)).toEqual({ tokens: 3000, atMs: 100 });
    expect(chatRefill({ tokens: 2900, atMs: 0 }, 99)).toEqual({ tokens: 2999, atMs: 99 });
  });
  it('a clock going backwards or standing still adds nothing and keeps the clock', () => {
    expect(chatRefill({ tokens: 500, atMs: 1000 }, 400)).toEqual({ tokens: 500, atMs: 1000 });
    expect(chatRefill({ tokens: 500, atMs: 1000 }, 1000)).toEqual({ tokens: 500, atMs: 1000 });
  });
});

describe('chatRetryAfterSec exact', () => {
  it('rounds up whole seconds, minimum 1', () => {
    expect(chatRetryAfterSec(0)).toBe(1);
    expect(chatRetryAfterSec(1)).toBe(1);
    expect(chatRetryAfterSec(999)).toBe(1);
    expect(chatRetryAfterSec(CHAT_COST_MILLI)).toBe(1);
    expect(chatRetryAfterSec(2000)).toBe(1);
    expect(chatRetryAfterSec(-1000)).toBe(2);
    expect(chatRetryAfterSec(-1001)).toBe(3);
    expect(chatRetryAfterSec(-2000)).toBe(3);
  });
});

describe('validateChatText exact', () => {
  it('range guards', () => {
    const b = Uint8Array.from([0x41, 0x42]);
    expect(validateChatText(b, 0, 2)).toBe(true);
    expect(validateChatText(b, 1, 2)).toBe(true);
    expect(validateChatText(b, 0, 3)).toBe(false);
    expect(validateChatText(b, -1, 2)).toBe(false);
    expect(validateChatText(b, 1, 1)).toBe(false);
    expect(validateChatText(b, 2, 1)).toBe(false);
  });
  it('ASCII and control edges', () => {
    expect(v([0x1f, 0x41])).toBe(false);
    expect(v([0x20, 0x41])).toBe(true);
    expect(v([0x7e])).toBe(true);
    expect(v([0x7f, 0x41])).toBe(false);
    expect(v([0x20, 0x20])).toBe(false);
  });
  it('lead byte ranges', () => {
    expect(v([0xc1, 0x81])).toBe(false);
    expect(v([0xc2, 0xa1])).toBe(true);
    expect(v([0xdf, 0xbf])).toBe(true);
    expect(v([0x80])).toBe(false);
    expect(v([0xf5, 0x80, 0x80, 0x80])).toBe(false);
    expect(v([0xf4, 0x8f, 0xbf, 0xbf])).toBe(true);
    expect(v([0xf4, 0x90, 0x80, 0x80])).toBe(false);
    expect(v([0xf0, 0x8f, 0xbf, 0xbf])).toBe(false);
    expect(v([0xf0, 0x90, 0x80, 0x80])).toBe(true);
    expect(v([0xef, 0xbf, 0xbf])).toBe(true);
  });
  it('truncation and continuation bytes', () => {
    expect(v([0xc3])).toBe(false);
    expect(v([0xc3, 0x28])).toBe(false);
    expect(v([0xe2, 0x82])).toBe(false);
    expect(v([0xe2, 0x82, 0x28])).toBe(false);
    expect(v([0xe2, 0x28, 0xac])).toBe(false);
    expect(v([0xf0, 0x9f, 0x98])).toBe(false);
    expect(v([0xe2, 0x82, 0xac])).toBe(true);
  });
  it('overlong and surrogates for 3-byte', () => {
    expect(v([0xe0, 0x9f, 0xbf])).toBe(false); // U+07FF overlong
    expect(v([0xe0, 0xa0, 0x80])).toBe(true); // U+0800
    expect(v([0xed, 0x9f, 0xbf])).toBe(true); // U+D7FF
    expect(v([0xed, 0xa0, 0x80])).toBe(false); // U+D800
    expect(v([0xed, 0xbf, 0xbf])).toBe(false); // U+DFFF
    expect(v([0xee, 0x80, 0x80])).toBe(true); // U+E000
  });
  it('C1 controls', () => {
    expect(v([0xc2, 0x80])).toBe(false);
    expect(v([0xc2, 0x9f])).toBe(false);
    expect(v([0xc2, 0xa0, 0x41])).toBe(true); // NBSP then A
    expect(v([0xc2, 0xa0])).toBe(false); // NBSP alone
  });
  it('blank code points alone are invisible, one letter makes them visible', () => {
    const blanks: number[][] = [
      [0xc2, 0xa0], [0xe1, 0x9a, 0x80], [0xe1, 0xa0, 0x8e], [0xe2, 0x80, 0x80], [0xe2, 0x80, 0x8d], [0xe2, 0x80, 0xa8],
      [0xe2, 0x80, 0xa9], [0xe2, 0x80, 0xaf], [0xe2, 0x81, 0x9f], [0xe2, 0x81, 0xa0], [0xe3, 0x80, 0x80], [0xef, 0xbb, 0xbf],
    ];
    for (const bl of blanks) {
      expect(v(bl)).toBe(false);
      expect(v([...bl, 0x41])).toBe(true);
    }
    expect(v([0xe2, 0x80, 0x8e])).toBe(true); // U+200E is not blank
    expect(v([0xe2, 0x80, 0xaa])).toBe(true); // U+202A
    expect(v([0xe1, 0x9a, 0x81])).toBe(true); // U+1681
    expect(v([0xe1, 0xa0, 0x8f])).toBe(true); // U+180F
  });
});
