import { describe, expect, it } from 'vitest';
import { DuelArgsError, parseDuelArgs } from '../../tools/sim/ai-duel-args';

describe('parseDuelArgs mutation audit', () => {
  it('defaults', () => {
    {
      expect(parseDuelArgs([])).toEqual({ aiLevel: 4, seeds: 4, teamSize: 1, json: false });
    
    }
    {
      expect(parseDuelArgs(['--ai-level', '2', '--seeds', '9', '--team-size', '2', '--json'])).toEqual({ aiLevel: 2, seeds: 9, teamSize: 2, json: true });
    
    }
  });
  it('ai-level range 1..5 inclusive', () => {
    {
      expect(parseDuelArgs(['--ai-level', '1']).aiLevel).toBe(1);
      expect(parseDuelArgs(['--ai-level', '5']).aiLevel).toBe(5);
      expect(() => parseDuelArgs(['--ai-level', '0'])).toThrow(DuelArgsError);
      expect(() => parseDuelArgs(['--ai-level', '6'])).toThrow(/--ai-level: expected a whole number 1\.\.5, got "6"/);
    
    }
    {
      expect(parseDuelArgs(['--seeds', '100000']).seeds).toBe(100000);
      expect(() => parseDuelArgs(['--seeds', '100001'])).toThrow(/--seeds: expected a whole number 1\.\.100000/);
      expect(() => parseDuelArgs(['--seeds', '0'])).toThrow(DuelArgsError);
    
    }
  });
  it('team-size only 1 or 2', () => {
    {
      expect(parseDuelArgs(['--team-size', '1']).teamSize).toBe(1);
      expect(() => parseDuelArgs(['--team-size', '3'])).toThrow(/--team-size: expected a whole number 1\.\.2/);
    
    }
    {
      for (const bad of ['1.0', '1e1', '0x2', ' 2', '+2', '']) {
        expect(() => parseDuelArgs(['--seeds', bad])).toThrow(DuelArgsError);
      }
    
    }
  });
  it('unknown option and flag-looking value name the culprit', () => {
    {
      expect(() => parseDuelArgs(['--bogus'])).toThrow(/^--bogus: /);
      expect(() => parseDuelArgs(['--seeds', '-1'])).toThrow(/^--seeds: /);
    }
  });
});
