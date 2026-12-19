import { describe, expect, it } from 'vitest';
import { decodeText, encodeText } from './text-codec';

const ascii = (s: string): number[] => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i));
const enc = (s: string): string => encodeText(Uint8Array.from(ascii(s)));
const dec = (t: string): number[] => Array.from(decodeText(t) as Uint8Array);

describe('text-codec audit', () => {
  it('encodes RFC 4648 vectors including padding', () => {
    expect(encodeText(new Uint8Array())).toBe('');
    expect(enc('f')).toBe('Zg==');
    expect(enc('fo')).toBe('Zm8=');
    expect(enc('foo')).toBe('Zm9v');
    expect(enc('foobar')).toBe('Zm9vYmFy');
    expect(encodeText(Uint8Array.from([0xfb, 0xff, 0xbf]))).toBe('+/+/');
  });

  it('decodes vectors to exact bytes and lengths', () => {
    expect(dec('')).toEqual([]);
    expect(dec('Zg==')).toEqual([0x66]);
    expect(dec('Zm8=')).toEqual([0x66, 0x6f]);
    expect(dec('Zm9vYmFy')).toEqual(ascii('foobar'));
    expect(dec('+/+/')).toEqual([0xfb, 0xff, 0xbf]);
    expect(dec('AAAAAA==')).toEqual([0, 0, 0, 0]);
  });

  it('rejects bad length, alphabet, misplaced padding and non-ASCII', () => {
    const bad = ['Zg=', 'Zg', 'Zg=a', '=Zg=', 'Z===', 'Zm9v=', 'Zm-v', 'Zm_v', 'Zm9é', 'Zg==Zm9v', 'Zm=v'];
    for (const t of bad) expect(decodeText(t), t).toBeUndefined();
  });

  it('round-trips byte patterns across lengths', () => {
    for (let n = 0; n < 8; n++) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 37 + 250) & 255);
      expect(dec(encodeText(b))).toEqual(Array.from(b));
    }
  });
});
