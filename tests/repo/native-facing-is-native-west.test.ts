import { describe, expect, it } from 'vitest';
import { isNativeWest, NATIVE_FACING } from '../../src/game/assets/native-facing';

describe('isNativeWest', () => {
  it('is true for sprites declared west', () => {
    for (const name of ['abyssor', 'nykra', 'zephra']) {
      expect(NATIVE_FACING[name]).toBe('west');
      expect(isNativeWest(name)).toBe(true);
    }
  });

  it('is false for east sprites', () => {
    expect(NATIVE_FACING.fiara).toBe('east');
    expect(isNativeWest('fiara')).toBe(false);
  });

  it('is false for front sprites', () => {
    expect(NATIVE_FACING.echo).toBe('front');
    expect(isNativeWest('echo')).toBe(false);
  });

  it('is false for unknown names, the empty string and inherited keys', () => {
    expect(isNativeWest('no-such-hero')).toBe(false);
    expect(isNativeWest('')).toBe(false);
    expect(isNativeWest('constructor')).toBe(false);
    expect(isNativeWest('Abyssor')).toBe(false);
  });
});
