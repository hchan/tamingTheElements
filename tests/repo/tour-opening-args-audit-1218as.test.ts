import { describe, expect, it } from 'vitest';
import { parseTourOpeningArgs } from '../../tools/sim/tour-opening-args';

const A = ['node', 'cli'];

describe('parseTourOpeningArgs mutation audit', () => {
  it('defaults are 12 seeds and 6 seconds', () => {
    {
      expect(parseTourOpeningArgs(A)).toEqual({ n: 12, secs: 6 });
    
    }
    {
      expect(parseTourOpeningArgs([...A, '3', '9'])).toEqual({ n: 3, secs: 9 });
      expect(parseTourOpeningArgs([...A, '5'])).toEqual({ n: 5, secs: 6 });
    
    }
  });
  it('boundary: 1 is accepted, 0 is rejected', () => {
    {
      expect(parseTourOpeningArgs([...A, '1', '1'])).toEqual({ n: 1, secs: 1 });
      expect(() => parseTourOpeningArgs([...A, '0'])).toThrow(/seeds must be a positive integer, got "0"/);
      expect(() => parseTourOpeningArgs([...A, '2', '0'])).toThrow(/seconds must be a positive integer, got "0"/);
    
    }
    {
      for (const bad of ['', '-1', '1.5', '1e2', '0x10', ' 3', '+3']) {
        expect(() => parseTourOpeningArgs([...A, bad])).toThrow(/seeds must be/);
      }
    
    }
  });
  it('rejects unsafe integers', () => {
    {
      expect(() => parseTourOpeningArgs([...A, '99999999999999999999'])).toThrow(/positive integer/);
    
    }
  });
  it('exactly 4 args is fine, a 5th throws naming it', () => {
    {
      expect(parseTourOpeningArgs([...A, '2', '3'])).toEqual({ n: 2, secs: 3 });
      expect(() => parseTourOpeningArgs([...A, '2', '3', 'zzz'])).toThrow(/unexpected extra argument "zzz"/);
    }
  });
});
