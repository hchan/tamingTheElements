import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe as suite, expect, it } from 'vitest';
import { classicVerdict, describe, load, type Tournament } from '../../tools/sim/ai-variety-summary';

const fixture: Tournament = {
  matches: 10,
  ranking: [
    { race: 'fire', winRate: 0.7 },
    { race: 'water', winRate: 0.4 },
  ],
  pairs: [
    { a: 'fire', b: 'water', endReasons: { ko: 3, timeout: 1, stalemate: 2 }, meanTicks: 500, matches: 6 },
    { a: 'fire', b: 'air', endReasons: { ko: 3, timeout: 0, stalemate: 1 }, meanTicks: 1000, matches: 4 },
  ],
};

suite('ai-variety-summary', () => {
  it('describes stalemates, timeouts, spread, mean seconds and stall involvement', () => {
    // mean = (500*6 + 1000*4) / 10 / 50 = 14 s; spread = 70 - 40 = 30 pp; fire is in both stalemate pairs.
    expect(describe(fixture)).toBe(
      '10 matches, stalemates 3, timeouts 1, win spread 30pp, mean 14s; stall involvement fire:3 water:2 air:1',
    );
  });

  it('reports none when nothing stalled and tolerates an empty ranking', () => {
    const t: Tournament = {
      matches: 0,
      ranking: [],
      pairs: [{ a: 'x', b: 'y', endReasons: { ko: 1, timeout: 0, stalemate: 0 }, meanTicks: 0, matches: 0 }],
    };
    expect(describe(t)).toBe('0 matches, stalemates 0, timeouts 0, win spread 0pp, mean 0s; stall involvement none');
  });

  it('loads bare and wrapped tournament JSON and returns undefined for missing files and throws on bad ones', () => {
    const scratch = resolve(import.meta.dirname, '../../.scratch');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'ai-var-'));
    writeFileSync(join(dir, 'bare.json'), JSON.stringify(fixture));
    writeFileSync(join(dir, 'wrapped.json'), JSON.stringify({ tournament: fixture }));
    writeFileSync(join(dir, 'bad.json'), '{nope');
    expect(load(dir, 'bare')).toEqual(fixture);
    expect(load(dir, 'wrapped')).toEqual(fixture);
    expect(() => load(dir, 'bad')).toThrow(/unreadable/);
    expect(load(dir, 'absent')).toBeUndefined();
  });

  suite('classicVerdict', () => {
    const scratchDir = (): string => {
      const scratch = resolve(import.meta.dirname, '../../.scratch');
      mkdirSync(scratch, { recursive: true });
      return mkdtempSync(join(scratch, 'ai-var-classic-'));
    };
    const withClassic = (meanTicks: number): string => {
      const dir = scratchDir();
      const t: Tournament = { ...fixture, pairs: [{ a: 'fire', b: 'water', endReasons: { ko: 3, timeout: 1, stalemate: 2 }, meanTicks, matches: 6 }] };
      writeFileSync(join(dir, 'classic-s2.json'), JSON.stringify(t));
      writeFileSync(join(dir, 'classic-s6.json'), JSON.stringify({ tournament: t }));
      return dir;
    };

    it('is unknown, not identical, when both dirs have no classic files', () => {
      const a = scratchDir();
      const b = scratchDir();
      expect(classicVerdict(a, b)).toMatch(/^n\/a \(classic-s2 missing in /);
    });

    it('is unknown when only one side has the files', () => {
      const full = withClassic(500);
      const empty = scratchDir();
      expect(classicVerdict(full, empty)).toContain(`missing in ${empty}`);
      expect(classicVerdict(empty, full)).toContain(`missing in ${empty}`);
    });

    it('is unknown when one of the four files is corrupt', () => {
      const a = withClassic(500);
      const b = withClassic(500);
      writeFileSync(join(b, 'classic-s6.json'), '{nope');
      expect(classicVerdict(a, b)).toBe(`n/a (classic-s6 unreadable in ${b})`);
    });

    it('compares when all four files loaded', () => {
      expect(classicVerdict(withClassic(500), withClassic(500))).toBe('true');
      expect(classicVerdict(withClassic(500), withClassic(501))).toBe('false');
    });
  });

  suite('cli arguments', () => {
    const run = (...args: string[]) =>
      spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/ai-variety-summary.ts', ...args], {
        cwd: resolve(import.meta.dirname, '../..'),
        encoding: 'utf8',
        timeout: 180_000,
      });

    it('rejects an unknown flag with status 2 and prints no folder section', () => {
      const r = run('--bogus');
      expect(r.status).toBe(2);
      expect(r.stdout + r.stderr).not.toContain('== --bogus');
    });

    it('prints usage and exits 0 for --help', () => {
      const r = run('--help');
      expect(r.status).toBe(0);
      expect(r.stdout + r.stderr).toContain('usage');
    });

    it('reports a truncated classic file as unreadable (not missing) and exits 2; an absent one stays missing', () => {
      const scratch = resolve(import.meta.dirname, '../../.scratch');
      mkdirSync(scratch, { recursive: true });
      const bad = mkdtempSync(join(scratch, 'ai-var-corrupt-'));
      const ok = mkdtempSync(join(scratch, 'ai-var-ok-'));
      writeFileSync(join(bad, 'classic-s2.json'), '{');
      const r = run(bad, ok);
      expect(r.status).toBe(2);
      expect(r.stderr).toContain(join(bad, 'classic-s2.json'));
      expect(r.stdout).toContain('classic-s2 unreadable');
      expect(r.stdout).not.toContain('classic-s2 missing');
      const absent = run(ok, mkdtempSync(join(scratch, 'ai-var-ok2-')));
      expect(absent.status).toBe(0);
      expect(absent.stdout).toContain('classic-s2 missing');
    });

    it('exits 2 when a folder does not exist', () => {
      expect(run('.scratch/ai-var-no-such-dir').status).toBe(2);
    });
  });
});
