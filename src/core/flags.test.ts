import { describe, expect, it } from 'vitest';
import { compareStrings } from './math/compare';
import {
  DEFAULT_SIM_FLAGS,
  FLAG_NAMES,
  decodeFlags,
  encodeFlags,
  flagBit,
  flagBits,
  flagsFromBits,
  type SimFlagName,
} from './flags';

describe('sim flags', () => {
  it('are off by default except the two Run switches', () => {
    expect(FLAG_NAMES.filter((n) => DEFAULT_SIM_FLAGS[n])).toEqual(['experimentalRunBoost', 'experimentalRunStunBreak']);
    expect(encodeFlags(DEFAULT_SIM_FLAGS)).toBe('experimentalRunBoost,experimentalRunStunBreak');
  });

  it('encodes sorted and round-trips, and an empty header decodes every flag off', () => {
    const f = { ...DEFAULT_SIM_FLAGS, withWeather: true, elementalAdvantage: true };
    expect(encodeFlags(f)).toBe('elementalAdvantage,experimentalRunBoost,experimentalRunStunBreak,withWeather');
    expect(decodeFlags(encodeFlags(f))).toEqual(f);
    expect(Object.values(decodeFlags('')).some(Boolean)).toBe(false);
  });

  it('encodes withMagic in sorted position and round-trips it (M2a)', () => {
    const f = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: true, withMagic: true, withOverTime: true };
    expect(DEFAULT_SIM_FLAGS.withMagic).toBe(false);
    expect(encodeFlags(f)).toBe('experimentalRunBoost,experimentalRunStunBreak,rulesetArcade,withCrowdControl,withMagic,withOverTime');
    expect(decodeFlags(encodeFlags(f))).toEqual(f);
    const onlyMagic = { ...decodeFlags(''), withMagic: true };
    expect(decodeFlags('withMagic')).toEqual(onlyMagic);
    expect(flagBits(f)).toBe(2 | 4 | 8 | 128 | 256 | 512);
    expect(flagsFromBits(256)).toEqual(onlyMagic);
  });

  it('rejects unknown flags', () => {
    expect(() => decodeFlags('nope')).toThrow(/unknown sim flag/);
  });

  it('keeps every older flag on its bit: rulesetArcade sorts after them, tester-only testerCapture after that (FUN-DESIGN section 6)', () => {
    expect(FLAG_NAMES).toEqual([
      'elementalAdvantage',
      'experimentalRunBoost',
      'experimentalRunStunBreak',
      'rulesetArcade',
      'testerCapture',
      'walkAboveActionBar',
      'walkSwapInPlace',
      'withCrowdControl',
      'withMagic',
      'withOverTime',
      'withSummons',
      'withWeather',
      'xTrainingHitStun',
      'yAssist',
    ]);
    expect(FLAG_NAMES.at(-1)).toBe('yAssist');
    // withMagic (SIM_VERSION 168, M2a) sorts after withCrowdControl and moves every later flag up one bit.
    expect(flagBit('yAssist')).toBe(8192);
    expect(flagBit('xTrainingHitStun')).toBe(4096);
    expect(flagBit('withWeather')).toBe(2048);
    expect(flagBit('withSummons')).toBe(1024);
    expect(flagBit('withOverTime')).toBe(512);
    expect(flagBit('withMagic')).toBe(256);
    expect(flagBit('withCrowdControl')).toBe(128);
    expect(flagBit('walkSwapInPlace')).toBe(64);
    expect(flagBit('walkAboveActionBar')).toBe(32);
    expect(flagBit('elementalAdvantage')).toBe(1);
    expect(flagBit('experimentalRunBoost')).toBe(2);
    expect(flagBit('experimentalRunStunBreak')).toBe(4);
    expect(flagBit('rulesetArcade')).toBe(8);
    expect(flagBit('testerCapture')).toBe(16);
  });

  it('encodes rulesetArcade in the replay header and flagsFromBits inverts flagBits', () => {
    const f = { ...DEFAULT_SIM_FLAGS, elementalAdvantage: true, rulesetArcade: true };
    expect(encodeFlags(f)).toBe('elementalAdvantage,experimentalRunBoost,experimentalRunStunBreak,rulesetArcade');
    expect(decodeFlags(encodeFlags(f))).toEqual(f);
    for (let bits = 0; bits < 1 << FLAG_NAMES.length; bits++) {
      expect(flagBits(flagsFromBits(bits))).toBe(bits);
      expect(flagBits(flagsFromBits(bits | (1 << 16)))).toBe(bits);
    }
  });
});

describe('sim flag wire bits (net handshake flagBits)', () => {
  /** Literal pins: the handshake sends flagBits next to simVersion, so any shift is a wire-format change. */
  const PINNED_BITS: Record<SimFlagName, number> = {
    elementalAdvantage: 1,
    experimentalRunBoost: 2,
    experimentalRunStunBreak: 4,
    rulesetArcade: 8,
    testerCapture: 16,
    walkAboveActionBar: 32,
    walkSwapInPlace: 64,
    withCrowdControl: 128,
    withMagic: 256,
    withOverTime: 512,
    withSummons: 1024,
    withWeather: 2048,
    xTrainingHitStun: 4096,
    yAssist: 8192,
  };
  const HINT =
    'An inserted, removed or reordered sim flag changes the net handshake and replay wire format: bump SIM_VERSION and update this table deliberately.';

  it('pins the exact bit of every flag', () => {
    for (const name of FLAG_NAMES) {
      expect(PINNED_BITS[name], `${name} is not pinned. ${HINT}`).toBeDefined();
      expect(flagBit(name), `${name} bit moved. ${HINT}`).toBe(PINNED_BITS[name]);
      expect(flagBits({ ...decodeFlags(''), [name]: true }), `${name} flagBits moved. ${HINT}`).toBe(PINNED_BITS[name]);
    }
  });

  it('the table covers exactly the flags in FLAG_NAMES', () => {
    expect(Object.keys(PINNED_BITS).sort(compareStrings), HINT).toEqual([...FLAG_NAMES].sort(compareStrings));
  });
});
