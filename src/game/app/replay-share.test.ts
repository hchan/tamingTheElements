import { describe, expect, it } from 'vitest';
import { decodeShareText, encodeShareText, SHARE_PREFIX } from './replay-share';

describe('replay share text', () => {
  it('round-trips JSON, including non-ASCII', () => {
    const json = JSON.stringify({ header: { seed: 1, name: 'Fiára ✓' }, hashes: [1, 2, 3] });
    const text = encodeShareText(json);
    expect(text.startsWith(SHARE_PREFIX)).toBe(true);
    expect(text).not.toContain('\n');
    expect(decodeShareText(`  ${text}\n`)).toEqual({ ok: true, json });
  });

  it('accepts a raw replay JSON body', () => {
    expect(decodeShareText(' {"a":1} ')).toEqual({ ok: true, json: '{"a":1}' });
  });

  it('rejects empty, foreign and damaged text', () => {
    expect(decodeShareText('  ').ok).toBe(false);
    expect(decodeShareText('hello').ok).toBe(false);
    expect(decodeShareText(`${SHARE_PREFIX}@@@`)).toEqual({ ok: false, message: 'Replay text is damaged.' });
    expect(decodeShareText(`${SHARE_PREFIX}/w==`).ok).toBe(false);
  });
});
