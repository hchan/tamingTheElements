import { describe, expect, it } from 'vitest';
import { CONF, redactNotice } from './conformance-ws-adapter';

describe('redactNotice', () => {
  it('keeps an astral char across the cut whole, never a lone high surrogate', () => {
    const out = redactNotice('x'.repeat(CONF.noticeMaxChars - 1) + '\u{1F600}');
    expect(out).toBe('x'.repeat(CONF.noticeMaxChars - 1) + '\u{1F600}');
    expect(out).not.toMatch(/[\uD800-\uDBFF]$/);
  });
  it('is surrogate safe for a JSON message too', () => {
    const msg = 'y'.repeat(CONF.noticeMaxChars - 1) + '\u{1F600}\u{1F600}';
    const out = redactNotice(JSON.stringify({ message: msg }));
    expect(out).not.toMatch(/[\uD800-\uDBFF]$/);
    expect(Array.from(out)).toHaveLength(CONF.noticeMaxChars);
  });
  it('returns the message of a JSON body', () => { expect(redactNotice('{"message":"hi"}')).toBe('hi'); });
  it('returns the raw text when message is not a string', () => { expect(redactNotice('{"message":5}')).toBe('{"message":5}'); });
  it('returns null text as is', () => { expect(redactNotice('null')).toBe('null'); });
  it('cuts plain ASCII to the limit', () => {
    expect(redactNotice('a'.repeat(200))).toBe('a'.repeat(CONF.noticeMaxChars));
  });
});
