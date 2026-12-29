/** With localStorage blocked, a choice made in Settings must still hold while the page is open. */
import { describe, expect, it } from 'vitest';
import { readDamageNumbers, writeDamageNumbers } from './damage-numbers-setting';
import { readGameSpeed, writeGameSpeed } from './game-speed-setting';
import { getRecordSetting, setRecordSetting } from './record-setting';
import { readVolumes, writeVolume } from './volume-setting';

describe('device settings with no localStorage', () => {
  it('keeps the volumes', () => {
    writeVolume('music', 0.2, undefined);
    writeVolume('sfx', 0, undefined);
    expect(readVolumes(undefined)).toEqual({ music: 0.2, sfx: 0 });
  });

  it('keeps the game speed and the damage numbers choice', () => {
    writeGameSpeed('turbo', undefined);
    writeDamageNumbers(false, undefined);
    expect(readGameSpeed(undefined)).toBe('turbo');
    expect(readDamageNumbers(undefined)).toBe(false);
  });

  it('keeps the record playtests checkbox', () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    try {
      setRecordSetting(true);
      expect(getRecordSetting()).toBe(true);
    } finally {
      if (real) Object.defineProperty(globalThis, 'localStorage', real);
    }
  });
});
