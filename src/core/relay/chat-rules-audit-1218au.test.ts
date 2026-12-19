import { describe, expect, it } from 'vitest';
import { CHAT_CAP_MILLI, chatRefill, chatRetryAfterSec, validateChatText } from './chat-rules';

const v = (...b: number[]): boolean => validateChatText(Uint8Array.from(b), 0, b.length);

describe('chat-rules audit', () => {
  it('chatRefill adds elapsed ms, caps, and ignores a backwards clock', () => {
    expect(chatRefill({ tokens: 100, atMs: 10 }, 60)).toEqual({ tokens: 150, atMs: 60 });
    expect(chatRefill({ tokens: 2900, atMs: 0 }, 500)).toEqual({
      tokens: CHAT_CAP_MILLI,
      atMs: 500,
    });
    expect(chatRefill({ tokens: 100, atMs: 50 }, 20)).toEqual({ tokens: 100, atMs: 50 });

    // retry-after rounds up with a floor of one
    expect(chatRetryAfterSec(1000)).toBe(1);
    expect(chatRetryAfterSec(2000)).toBe(1);
    expect(chatRetryAfterSec(999)).toBe(1);
    expect(chatRetryAfterSec(0)).toBe(1);
    expect(chatRetryAfterSec(-1)).toBe(2);
    expect(chatRetryAfterSec(-1000)).toBe(2);
    expect(chatRetryAfterSec(-1001)).toBe(3);
  });

  it('rejects control, DEL, C1 and accepts the boundary printable chars', () => {
    expect(v(0x1f)).toBe(false);
    expect(v(0x41, 0x1f)).toBe(false);
    expect(v(0x7e)).toBe(true);
    expect(v(0x41, 0x7f)).toBe(false);
    expect(v(0xc2, 0x9f)).toBe(false);
    expect(v(0xc2, 0xa1)).toBe(true);
    expect(v(0xc1, 0xbf)).toBe(false);
    expect(v(0xc2, 0xa0, 0x41)).toBe(true);
    expect(v(0xc2, 0xa0)).toBe(false);
  });

  it('rejects overlongs, surrogates, out-of-range and truncated sequences', () => {
    expect(v(0xe0, 0x9f, 0xbf)).toBe(false);
    expect(v(0xe0, 0xa0, 0x80)).toBe(true);
    expect(v(0xed, 0x9f, 0xbf)).toBe(true);
    expect(v(0xed, 0xa0, 0x80)).toBe(false);
    expect(v(0xee, 0x80, 0x80)).toBe(true);
    expect(v(0xf0, 0x8f, 0xbf, 0xbf)).toBe(false);
    expect(v(0xf0, 0x90, 0x80, 0x80)).toBe(true);
    expect(v(0xf4, 0x8f, 0xbf, 0xbf)).toBe(true);
    expect(v(0xf4, 0x90, 0x80, 0x80)).toBe(false);
    expect(v(0xf5, 0x80, 0x80, 0x80)).toBe(false);
    expect(v(0xe2, 0x82)).toBe(false);
    expect(v(0xc3, 0x41)).toBe(false);
    expect(v(0x41, 0xc3)).toBe(false);
  });

  it('treats listed blank code points as invisible and honours start/end', () => {
    const blanks = [
      [0x20],
      [0xe3, 0x80, 0x80],
      [0xef, 0xbb, 0xbf],
      [0xe2, 0x81, 0xa0],
      [0xe2, 0x80, 0x8d],
      [0xe1, 0x9a, 0x80],
      [0xe1, 0xa0, 0x8e],
      [0xe2, 0x80, 0xa8],
      [0xe2, 0x80, 0xaf],
      [0xe2, 0x81, 0x9f],
    ];
    for (const b of blanks) expect(v(...b)).toBe(false);
    expect(v(0xe2, 0x80, 0x8e)).toBe(true);
    const a = Uint8Array.from([0x20, 0x41, 0x20]);
    expect(validateChatText(a, 1, 2)).toBe(true);
    expect(validateChatText(a, 0, 1)).toBe(false);
    expect(validateChatText(a, 0, 4)).toBe(false);
    expect(validateChatText(a, -1, 2)).toBe(false);
    expect(validateChatText(a, 2, 2)).toBe(false);
    expect(validateChatText(Uint8Array.from([0x41, 0xff]), 0, 1)).toBe(true);
  });
});
