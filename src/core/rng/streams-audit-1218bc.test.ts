import { describe, expect, it } from 'vitest';
import { STREAM_NAMES, createStreams, loadStreams, saveStreams } from './streams';

describe('streams audit 1218bc', () => {
  it('lists the five sim streams in a fixed order', () => {
    expect([...STREAM_NAMES]).toEqual(['combat', 'capture', 'spawn', 'meta', 'cosmetic']);
  });

  it('createStreams is seed-deterministic and gives each stream its own state', () => {
    const a = createStreams(7);
    const b = createStreams(7);
    const c = createStreams(8);
    expect(Array.from(saveStreams(a))).toEqual(Array.from(saveStreams(b)));
    expect(Array.from(saveStreams(a))).not.toEqual(Array.from(saveStreams(c)));
    const firsts = STREAM_NAMES.map((n) => Array.from(a[n].saveState()).join(','));
    expect(new Set(firsts).size).toBe(STREAM_NAMES.length);
  });

  it('saveStreams packs 4 words per stream in name order', () => {
    const s = createStreams(3);
    const saved = saveStreams(s);
    expect(saved.length).toBe(20);
    STREAM_NAMES.forEach((n, i) => {
      expect(Array.from(saved.subarray(i * 4, i * 4 + 4))).toEqual(Array.from(s[n].saveState()));
    });
  });

  it('loadStreams restores every stream and rejects a wrong length', () => {
    const s = createStreams(3);
    const saved = saveStreams(s);
    const expected = STREAM_NAMES.map((n) => s[n].nextU32());
    const t = createStreams(99);
    loadStreams(t, saved);
    expect(STREAM_NAMES.map((n) => t[n].nextU32())).toEqual(expected);
    expect(() => { loadStreams(t, new Uint32Array(16)); }).toThrow(RangeError);
    expect(() => { loadStreams(t, new Uint32Array(24)); }).toThrow(RangeError);
  });
});
