import { describe, expect, it } from 'vitest';
import { memoryStore } from '../memory-store-kit';
import { readLocalFlag, writeLocalFlag } from './local-flag';

describe('local flag', () => {
  it("reads '1' as true and everything else as false", () => {
    const s = memoryStore();
    expect(readLocalFlag('k', s)).toBe(false);
    s.data.set('k', '1');
    expect(readLocalFlag('k', s)).toBe(true);
    for (const v of ['0', 'true', '']) {
      s.data.set('k', v);
      expect(readLocalFlag('k', s)).toBe(false);
    }
    expect(readLocalFlag('k', undefined)).toBe(false);
  });
  it('writes 1 and 0', () => {
    const s = memoryStore();
    writeLocalFlag('k', true, s);
    expect(s.data.get('k')).toBe('1');
    writeLocalFlag('k', false, s);
    expect(s.data.get('k')).toBe('0');
  });
  it('treats a throwing store as off and does not throw on write', () => {
    const bad = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(readLocalFlag('k', bad)).toBe(false);
    expect(() => {
      writeLocalFlag('k', true, bad);
    }).not.toThrow();
  });
});
