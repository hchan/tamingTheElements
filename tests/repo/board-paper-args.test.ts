import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parseBoardPaperArgs } from '../../tools/sim/board-paper';

// argv is the user arguments after the script (process.argv.slice(2)).
describe('parseBoardPaperArgs', () => {
  it('defaults to 2000 games', () => {
    expect(parseBoardPaperArgs([])).toEqual({ games: 2000, ai: 'greedy' });
  });
  it('accepts a positive integer of digits', () => {
    expect(parseBoardPaperArgs(['500'])).toEqual({ games: 500, ai: 'greedy' });
    expect(parseBoardPaperArgs(['1'])).toEqual({ games: 1, ai: 'greedy' });
  });
  it.each(['abc', '1e3', ' 5', '5 ', '2.5', '-3', '+4', '0', '00', '', '0x10', 'Infinity', '99999999999999999999'])(
    'rejects %j naming the argument',
    (bad) => {
      const r = parseBoardPaperArgs([bad]);
      expect('error' in r).toBe(true);
      if ('error' in r) expect(r.error).toContain('games');
    },
  );
  it.each(['greedy', 'easy', 'normal', 'hard'])('accepts --ai %s', (ai) => {
    expect(parseBoardPaperArgs(['--ai', ai])).toEqual({ games: 2000, ai });
    expect(parseBoardPaperArgs(['300', '--ai', ai])).toEqual({ games: 300, ai });
    expect(parseBoardPaperArgs(['--ai', ai, '300'])).toEqual({ games: 300, ai });
  });
  it.each([['--ai'], ['--ai', 'insane'], ['--ai', 'Normal'], ['--ai', '']])('rejects %j', (...bad) => {
    const r = parseBoardPaperArgs(bad[0] as string[]);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('--ai');
  });
  it('exits 2 on an unknown --ai value', () => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'tools/sim/board-paper.ts', '--ai', 'bogus'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--ai');
  });
});
