import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emitMissedAlarm, main, passesOnMain, statusFile, type Deps, type StoredStatus } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const FAIL = 'aaaaaaa1111111';
const GREEN = 'ccccccc1111111';
const MAIN = 'ddddddd1111111';
// Linear history FAIL -> GREEN -> MAIN.
const ORDER = [FAIL, GREEN, MAIN];
const isAncestor = (a: string, b: string): boolean => ORDER.indexOf(a) !== -1 && ORDER.indexOf(a) <= ORDER.indexOf(b);

const run = async (status: object, withDep = true): Promise<string> => {
  const dir = mkdtempSync(join(scratchRoot(), 'pc-gate-passes-'));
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

describe('passesOnMain (direct)', () => {
  const st = (o: Partial<StoredStatus>): StoredStatus => ({ ...EMPTY_STATUS, rawId: null, jobId: null, failure: null, failed: [], updatedAt: '', state: 'red', sha: FAIL, lastGreenSha: GREEN, ...o });
  it('red sha with a later green that is an ancestor of HEAD: returns the green', () => {
    expect(passesOnMain(st({}), MAIN, isAncestor)).toBe(GREEN);
    expect(passesOnMain(st({ state: 'not-run' }), MAIN, isAncestor)).toBe(GREEN);
  });
  it('green equal to HEAD counts when it contains the failed sha', () => {
    expect(passesOnMain(st({ lastGreenSha: MAIN }), MAIN, isAncestor)).toBe(MAIN);
  });
  it('green on a non-ancestor of HEAD does not count', () => {
    const side = 'eeeeeee1111111'; // contains FAIL but is on a side branch, not under MAIN
    const anc = (a: string, b: string): boolean => (b === side ? a === FAIL || a === side : isAncestor(a, b));
    expect(passesOnMain(st({ lastGreenSha: side }), MAIN, anc)).toBeNull();
  });
  it('green not containing the failed sha does not count', () => {
    expect(passesOnMain(st({ sha: GREEN, lastGreenSha: FAIL }), MAIN, isAncestor)).toBeNull();
  });
  it('a pass status is never reported (nothing to recover)', () => {
    expect(passesOnMain(st({ state: 'pass' }), MAIN, isAncestor)).toBeNull();
  });
  it('undefined head or undefined isAncestor: no claim', () => {
    expect(passesOnMain(st({}), undefined, isAncestor)).toBeNull();
    expect(passesOnMain(st({}), MAIN, undefined)).toBeNull();
  });
  it('missing or equal green, missing sha: no claim', () => {
    expect(passesOnMain(st({ lastGreenSha: null }), MAIN, isAncestor)).toBeNull();
    expect(passesOnMain(st({ lastGreenSha: FAIL }), MAIN, isAncestor)).toBeNull();
    expect(passesOnMain(st({ sha: null }), MAIN, isAncestor)).toBeNull();
  });
  it('unknown ancestry (isAncestor throws): no claim', () => {
    expect(passesOnMain(st({}), MAIN, () => { throw new Error('unknown sha'); })).toBeNull();
  });
});

describe('emitMissedAlarm (direct)', () => {
  const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
  const mainLog = [{ sha: 'main1', ms: at(6, 30).getTime() }, { sha: 'old', ms: at(5, 0).getTime() }];
  const verdicts = [{ sha: 'old', endedMs: at(6, 0).getTime(), verdict: 'pass' }];
  const go = (facts: boolean): string[] => {
    const dir = mkdtempSync(join(scratchRoot(), 'pc-gate-missed-'));
    try {
      const file = join(dir, 'notify.log');
      writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, rawId: null, jobId: null, failure: null, failed: [], updatedAt: '' }));
      const d = { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now: () => at(12, 5), mainSha: () => 'main1', out: () => undefined, ...(facts ? { gateFacts: () => ({ mainLog, verdicts }) } : {}) } as unknown as Deps;
      emitMissedAlarm(d);
      return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  it('missed daytime slots emit one MISSED line', () => {
    const l = go(true);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatch(/pc-gate MISSED \d+ slots/);
  });
  it('no gate facts (nothing owed): emits nothing', () => {
    expect(go(false)).toEqual([]);
  });
});
