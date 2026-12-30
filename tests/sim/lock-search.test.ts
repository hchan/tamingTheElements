import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { repoRoot } from '../repo/helpers/repo-root';

// The fights are stubbed (they take minutes); the search, its report and its command line are real.
vi.mock('../../tools/sim/lock-run', () => ({
  VICTIMS: ['passive', 'wake'],
  runLock: (s: { loop: readonly string[] }) => ({ lockWall: s.loop.length, lockDamagePct: 1, safeWall: 0 }),
}));

let dir = '';
const argv = process.argv;

interface Report {
  readonly heroes: number;
  readonly found: { readonly setup: { readonly team0: readonly string[] }; readonly result: { readonly lockWall: number } }[];
}

describe('lock-search command', () => {
  beforeAll(() => { mkdirSync(resolve('.scratch'), { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'tte-lock-')); });
  afterAll(() => {
    process.argv = argv;
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes its report into a folder that does not exist yet, and replays a loop against every escape', async () => {
    const out = join(dir, 'fresh', 'sub', 'lock.json');
    const script = join(repoRoot, 'tools/sim/lock-search.ts');
    process.argv = ['node', script, '1v1', out];
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const { againstAll } = await import('../../tools/sim/lock-search');
    const report = JSON.parse(readFileSync(out, 'utf8')) as Report;
    expect(report.heroes).toBeGreaterThan(0);
    expect(new Set(report.found.map((f) => f.setup.team0[0])).size).toBe(report.heroes);
    // Mutation grows loops to four moves, and the longest are the ones kept.
    expect(Math.max(...report.found.map((f) => f.result.lockWall))).toBe(4);
    const first = report.found[0];
    if (!first) throw new Error('nothing found');
    expect(againstAll(first.setup as never).map((r) => r.victim)).toEqual(['passive', 'wake']);
  });
});
