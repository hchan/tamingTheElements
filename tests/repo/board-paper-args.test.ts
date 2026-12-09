import { describe, expect, it } from 'vitest';
import { parseBoardPaperArgs } from '../../tools/sim/board-paper';

// argv is the user arguments after the script (process.argv.slice(2)).
describe('parseBoardPaperArgs', () => {
  it('defaults to 2000 games', () => {
    expect(parseBoardPaperArgs([])).toEqual({ games: 2000 });
  });
  it('accepts a positive integer of digits', () => {
    expect(parseBoardPaperArgs(['500'])).toEqual({ games: 500 });
    expect(parseBoardPaperArgs(['1'])).toEqual({ games: 1 });
  });
  it.each(['abc', '1e3', ' 5', '5 ', '2.5', '-3', '+4', '0', '00', '', '0x10', 'Infinity', '99999999999999999999'])(
    'rejects %j naming the argument',
    (bad) => {
      const r = parseBoardPaperArgs([bad]);
      expect('error' in r).toBe(true);
      if ('error' in r) expect(r.error).toContain('games');
    },
  );
});
