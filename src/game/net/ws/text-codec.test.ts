import { describe, expect, it } from 'vitest';
import { decodeText, encodeText } from './text-codec';

const bytes = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0));

describe('text-codec', () => {
  it('matches RFC 4648 vectors', () => {
    const v: [string, string][] = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];
    for (const [plain, b64] of v) {
      expect(encodeText(bytes(plain))).toBe(b64);
      expect(Array.from(decodeText(b64) ?? [])).toEqual(Array.from(bytes(plain)));
    }
  });
  it('round-trips all byte values at every length mod 3', () => {
    const all = Uint8Array.from({ length: 256 }, (_, i) => i);
    for (let n = 253; n <= 256; n++) {
      const slice = all.slice(0, n);
      expect(Array.from(decodeText(encodeText(slice)) ?? [])).toEqual(Array.from(slice));
    }
  });
  it('uses + and / for 62 and 63', () => {
    expect(encodeText(Uint8Array.of(0xfb, 0xff, 0xbf))).toBe('+/+/');
  });
  it('rejects malformed text', () => {
    for (const bad of ['Zg=', 'Zg', 'Zm9v\n', 'Zm 9', 'Zg=a', '=g==', 'Zm9=Zm9v', 'Zm9_', 'Zé==', '****']) expect(decodeText(bad)).toBeUndefined();
  });
});
