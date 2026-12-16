import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parseBoardPaperArgs } from '../../tools/sim/board-paper';

// argv is the user arguments after the script (process.argv.slice(2)).
describe('parseBoardPaperArgs', () => {
  it('defaults to 2000 games', () => {
    expect(parseBoardPaperArgs([])).toEqual({ games: 2000, ai: 'greedy', powerPoints: false });
  });
  it('accepts a positive integer of digits', () => {
    expect(parseBoardPaperArgs(['500'])).toEqual({ games: 500, ai: 'greedy', powerPoints: false });
    expect(parseBoardPaperArgs(['1'])).toEqual({ games: 1, ai: 'greedy', powerPoints: false });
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
    expect(parseBoardPaperArgs(['--ai', ai])).toEqual({ games: 2000, ai, powerPoints: false });
    expect(parseBoardPaperArgs(['300', '--ai', ai])).toEqual({ games: 300, ai, powerPoints: false });
    expect(parseBoardPaperArgs(['--ai', ai, '300'])).toEqual({ games: 300, ai, powerPoints: false });
  });
  it.each([['--ai'], ['--ai', 'insane'], ['--ai', 'Normal'], ['--ai', '']])('rejects %j', (...bad) => {
    const r = parseBoardPaperArgs(bad);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('--ai');
  });
  it('exits 2 on an unknown --ai value', () => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'tools/sim/board-paper.ts', '--ai', 'bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--ai');
  });
  it('--power-points sets powerPoints, off by default', () => {
    expect(parseBoardPaperArgs(['--power-points'])).toEqual({ games: 2000, ai: 'greedy', powerPoints: true });
    expect(parseBoardPaperArgs(['50', '--power-points', '--ai', 'easy'])).toEqual({ games: 50, ai: 'easy', powerPoints: true });
    expect(parseBoardPaperArgs(['50'])).toEqual({ games: 50, ai: 'greedy', powerPoints: false });
  });
  it('rejects a repeated --power-points', () => {
    const r = parseBoardPaperArgs(['--power-points', '--power-points']);
    expect('error' in r).toBe(true);
  });
  it('exits 2 on an unknown flag, 0 with --power-points and prints the held line only then', () => {
    const run = (...a: string[]) => spawnSync(process.execPath, ['--import', 'tsx', 'tools/sim/board-paper.ts', ...a], { encoding: 'utf8', timeout: 180_000 });
    expect(run('--bogus', '5', '6').status).toBe(2);
    const on = run('30', '--power-points');
    expect(on.status).toBe(0);
    const m = /power points held at game end.*first mover (\d+\.\d+), second (\d+\.\d+)/.exec(on.stdout);
    expect(m).not.toBeNull();
    expect(Number(m?.[1]) + Number(m?.[2])).toBeGreaterThan(0);
    const off = run('30').stdout;
    expect(off).not.toContain('power points');
    // The perks change play (heals, reach), so the shared lines differ from the off run only when enablePowerPoints is called.
    const shared = on.stdout.split('\n').filter((l) => !l.includes('power points')).join('\n');
    expect(shared).not.toBe(off.trimEnd());
    const on200 = run('200', '--power-points').stdout.split('\n').filter((l) => !l.includes('power points')).join('\n');
    expect(on200).not.toBe(run('200').stdout);
  });
});
