import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main, statusFile, type Deps } from '../../tools/ci/pc-gate';

const FAIL = 'aaaaaaa1111111';
const GREEN = 'ccccccc1111111';
const MAIN = 'ddddddd1111111';
// Linear history FAIL -> GREEN -> MAIN.
const ORDER = [FAIL, GREEN, MAIN];
const isAncestor = (a: string, b: string): boolean => ORDER.indexOf(a) !== -1 && ORDER.indexOf(a) <= ORDER.indexOf(b);

const run = async (status: object, withDep = true): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-gate-passes-'));
  try {
    writeFileSync(statusFile(dir), JSON.stringify(status));
    const lines: string[] = [];
    const d = { env: {}, repo: dir, dir, now: () => new Date(2026, 10, 27, 12, 0), mainSha: () => MAIN, ...(withDep ? { isAncestor } : {}), out: (s: string) => { lines.push(s); } } as unknown as Deps;
    expect(await main(['status'], d)).toBe(0);
    return lines.join('');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

describe('pc-gate status: already passes on main', () => {
  const red = { state: 'red', sha: FAIL, failed: ['tests/x.test.ts'] };
  it('lastGreen after the failed sha: says so', async () => {
    expect(await run({ ...red, lastGreenSha: GREEN })).toContain('already passes on main ccccccc');
  });
  it('passing hourly run after the failed sha: says so', async () => {
    expect(await run({ ...red, hourly: { state: 'pass', sha: GREEN, failed: [], lastSubmitAt: 1, finishedAt: 2 } })).toContain('already passes on main ccccccc');
  });
  it('no later green: no claim', async () => {
    expect(await run({ ...red, lastGreenSha: null })).not.toContain('already passes');
    expect(await run({ ...red, lastGreenSha: FAIL })).not.toContain('already passes');
  });
  it('green not containing the failed sha: no claim', async () => {
    expect(await run({ ...red, sha: GREEN, lastGreenSha: FAIL })).not.toContain('already passes');
  });
  it('passing state or no ancestry dep: no claim', async () => {
    expect(await run({ state: 'pass', sha: FAIL, failed: [], lastGreenSha: GREEN })).not.toContain('already passes');
    expect(await run({ ...red, lastGreenSha: GREEN }, false)).not.toContain('already passes');
  });
});
