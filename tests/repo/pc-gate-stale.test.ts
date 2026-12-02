import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { freshSubmitHint, isStaleStatus } from '../../tools/ci/pc-gate-stale';
import { main, statusFile, type Deps } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const MAIN = 'bbbbbbb1111111';
const OLD = 'aaaaaaa1111111';
const DAY = new Date(2026, 10, 27, 12, 0);
const NIGHT = new Date(2026, 10, 27, 23, 30);

describe('pc-gate stale status (pure)', () => {
  it('flags pending, red and not-run on a differing sha only', () => {
    for (const state of ['pending', 'red', 'not-run']) {
      expect(isStaleStatus({ state, sha: OLD }, MAIN)).toBe(true);
      expect(isStaleStatus({ state, sha: MAIN }, MAIN)).toBe(false);
    }
    expect(isStaleStatus({ state: 'pass', sha: OLD }, MAIN)).toBe(false);
    expect(isStaleStatus({ state: 'red', sha: OLD }, undefined)).toBe(false);
    expect(isStaleStatus({ state: 'red', sha: null }, MAIN)).toBe(false);
  });

  it('hint names both shas and the fresh submit command, null when current', () => {
    const h = freshSubmitHint({ state: 'red', sha: OLD }, MAIN, DAY);
    expect(h).toContain('STALE');
    expect(h).toContain('aaaaaaa');
    expect(h).toContain('bbbbbbb');
    expect(h).toContain('pc:gate submit --force');
    expect(freshSubmitHint({ state: 'red', sha: MAIN }, MAIN)).toBeNull();
  });

  it('pending hint says the tick replaces or collects it, never submit --force', () => {
    const h = freshSubmitHint({ state: 'pending', sha: OLD }, MAIN, DAY);
    expect(h).toContain('STALE');
    expect(h).toContain('tick');
    expect(h).not.toContain('submit --force');
  });

  it('a pending job older than one slot prints an ACTION line, a fresh one does not', () => {
    const old = freshSubmitHint({ state: 'pending', sha: OLD, pendingSince: DAY.getTime() - 90 * 60_000 }, MAIN, DAY);
    expect(old).toContain('ACTION');
    expect(old).not.toContain('no action needed');
    expect(freshSubmitHint({ state: 'pending', sha: OLD, pendingSince: DAY.getTime() - 10 * 60_000 }, MAIN, DAY)).toContain('no action needed');
  });

  it('not-run and unreachable hints still show submit --force', () => {
    for (const state of ['not-run', 'unreachable']) expect(freshSubmitHint({ state, sha: OLD }, MAIN, DAY)).toContain('submit --force');
  });

  it('says quiet hours at night instead of the submit command', () => {
    const h = freshSubmitHint({ state: 'red', sha: OLD }, MAIN, NIGHT);
    expect(h).toContain('quiet hours until 07:00');
    expect(h).not.toContain('submit --force');
  });
});

describe('pc-gate status prints the fresh-submit hint', () => {
  const run = async (sha: string): Promise<string> => {
    const dir = mkdtempSync(join(scratchRoot(), 'pc-gate-stale-'));
    try {
      writeFileSync(statusFile(dir), JSON.stringify({ state: 'red', sha, failed: ['x'] }));
      const lines: string[] = [];
      const d = { env: {}, repo: dir, dir, now: () => new Date(2026, 10, 27, 12, 0), mainSha: () => MAIN, out: (s: string) => { lines.push(s); } } as unknown as Deps;
      expect(await main(['status'], d)).toBe(0);
      return lines.join('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  it('differing sha: hint present', async () => { expect(await run(OLD)).toMatch(/start fresh: pnpm pc:gate submit --force|quiet hours until 07:00/); });
  it('equal sha: no hint', async () => { expect(await run(MAIN)).not.toContain('start fresh'); });
});
