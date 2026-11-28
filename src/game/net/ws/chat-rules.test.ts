import { describe, expect, it } from 'vitest';
import { isBlankCp, sanitizeOutgoing, validateChatText } from './chat-rules';

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const ok = (s: string): boolean => validateChatText(enc(s), 0, enc(s).length);

describe('client chat rules', () => {
  it('isBlankCp flags invisible code points and not letters', () => {
    for (const cp of [0x20, 0xa0, 0x200b, 0x2028, 0x3000, 0xfeff]) expect(isBlankCp(cp), cp.toString(16)).toBe(true);
    for (const cp of [0x41, 0x1f600, 0x200e]) expect(isBlankCp(cp), cp.toString(16)).toBe(false);
  });

  it('validateChatText accepts plain and non-ASCII text', () => {
    expect(ok('gg')).toBe(true);
    expect(ok('good game \u{1f600}')).toBe(true);
  });

  it('validateChatText rejects empty, all-blank, control and invalid UTF-8', () => {
    expect(ok('')).toBe(false);
    expect(ok('   　')).toBe(false);
    expect(ok('a\nb')).toBe(false);
    expect(validateChatText(new Uint8Array([0xff, 0xfe]), 0, 2)).toBe(false);
  });

  it('validateChatText rejects bad ranges', () => {
    const b = enc('hello');
    expect(validateChatText(b, -1, 3)).toBe(false);
    expect(validateChatText(b, 0, 99)).toBe(false);
    expect(validateChatText(b, 3, 3)).toBe(false);
    expect(validateChatText(b, 1, 3)).toBe(true);
  });

  it('sanitizeOutgoing turns C0 into spaces, drops C1 and bidi controls, and trims', () => {
    expect(sanitizeOutgoing('  hi\tthere  ')).toBe('hi there');
    expect(sanitizeOutgoing('a\u0085b‮C')).toBe('abC');
    expect(sanitizeOutgoing('​ 　')).toBe('');
  });

  it('sanitizeOutgoing output is empty or passes validateChatText, and is NFC', () => {
    for (const s of ['hello', '\n\n', 'é', ' ‪ x ⁩ ']) {
      const out = sanitizeOutgoing(s);
      expect(out === '' || ok(out), JSON.stringify(s)).toBe(true);
    }
    expect(sanitizeOutgoing('é')).toBe('é');
  });
});
