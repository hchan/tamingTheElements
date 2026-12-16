import { describe, expect, it } from 'vitest';
import { DAMAGE_NUMBERS_KEY, readDamageNumbers, writeDamageNumbers } from './damage-numbers-setting';

const mem = (init?: string) => {
  let v = init ?? null;
  return { getItem: () => v, setItem: (_k: string, x: string) => void (v = x) };
};
const throwing = {
  getItem: (): string | null => { throw new Error('denied'); },
  setItem: (): void => { throw new Error('denied'); },
};

describe('damage numbers setting', () => {
  it('defaults to shown with no store or no value', () => {
    expect(readDamageNumbers(undefined)).toBe(true);
    expect(readDamageNumbers(mem())).toBe(true);
  });
  it('round-trips off and on', () => {
    const s = mem();
    writeDamageNumbers(false, s);
    expect(readDamageNumbers(s)).toBe(false);
    writeDamageNumbers(true, s);
    expect(readDamageNumbers(s)).toBe(true);
  });
  it('treats a bad value as shown', () => {
    expect(readDamageNumbers(mem('banana'))).toBe(true);
  });
  it('survives a throwing store', () => {
    expect(readDamageNumbers(throwing)).toBe(true);
    expect(() => { writeDamageNumbers(false, throwing); }).not.toThrow();
  });
  it('uses the device-local key', () => {
    expect(DAMAGE_NUMBERS_KEY).toBe('tte.damageNumbers');
  });
});
