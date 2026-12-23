import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importantFiles, loadInputs, restFiles } from '../../tools/ci/e2e-nightly-set';
import { main, readStatus, submitRetry, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { notRunStatus, pendingStatus, prevTotalFromHistory, tierOf, validateStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
let dir: string;
let calls: { cmd: string; args: string[] }[];
let err: string;

function deps(): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-01T21:00:00Z'),
    run: (cmd, args): RunResult => {
      calls.push({ cmd, args: [...args] });
      if (cmd === 'git' && args[0] === 'rev-parse') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
      if (cmd === 'corepack') return { code: 0, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-7\n', stderr: 'queued raw-7\n' };
      return { code: 0, stdout: '', stderr: '' };
    },
    out: () => undefined,
    err: (s) => {
      err += s;
    },
  };
}
const routerArgs = (): string[] => calls.find((c) => c.args.includes('--pc-detach'))?.args ?? [];

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-tier-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  calls = [];
  err = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly-e2e --tier', () => {
  it('important: passes exactly the important spec paths to the router and records the tier', () => {
    expect(main(['submit', '--tier', 'important'], deps())).toBe(0);
    const want = importantFiles(loadInputs()).map((f) => `tests/e2e/${f}`);
    const args = routerArgs();
    expect(args.slice(args.indexOf('--pc-detach') + 1)).toEqual(want);
    expect(args).toContain('--full');
    expect(readStatus(join(dir, 'gate'))).toMatchObject({ state: 'pending', tier: 'important', rawId: 'raw-7' });
  });
  it('rest: passes the rest spec paths', () => {
    main(['submit', '--tier=rest'], deps());
    const args = routerArgs();
    expect(args.slice(args.indexOf('--pc-detach') + 1)).toEqual([...restFiles(loadInputs()).map((f) => `tests/e2e/${f}`), '--shard=1/3']);
    expect(readStatus(join(dir, 'gate', 'rest'))?.tier).toBe('rest'); // the rest tier has its own status dir (nightly-rest.ts)
  });
  it('--tier full: no spec paths, no tier recorded', () => {
    expect(main(['submit', '--tier', 'full'], deps())).toBe(0);
    expect(routerArgs()).toEqual(expect.arrayContaining(['--full', '--pc-detach']));
    expect(routerArgs().some((a) => a.endsWith('.spec.ts'))).toBe(false);
    const st = readStatus(join(dir, 'gate'));
    expect(st?.tier).toBeUndefined();
    expect(st && tierOf(st)).toBe('full');
  });
  it('rejects an unknown tier', () => {
    expect(main(['submit', '--tier', 'nope'], deps())).toBe(2);
    expect(err).toMatch(/--tier is full, important or rest/);
    expect(calls).toEqual([]);
  });
});

describe('nightly submit-retry tier', () => {
  const failed = (tier?: 'important', sub = ''): void => {
    const d = join(dir, 'gate', sub);
    mkdirSync(d, { recursive: true });
    const st = notRunStatus('a'.repeat(40), new Date(2026, 10, 30, 23, 0).toISOString(), new Date(2026, 11, 1, 0, 0).toISOString(), 1, 'precheck failed at aaaaaaa; not submitted', '', tier);
    writeFileSync(join(d, 'nightly-status.json'), JSON.stringify(st));
  };
  const retryDeps = (): Deps => ({ ...deps(), now: () => new Date(2026, 11, 1, 0, 15) });
  it('no --tier inherits important from the failed status row', () => {
    failed('important');
    expect(submitRetry(retryDeps())).toBe(0);
    const args = routerArgs();
    expect(args.slice(args.indexOf('--pc-detach') + 1)).toEqual(importantFiles(loadInputs()).map((f) => `tests/e2e/${f}`));
    expect(readStatus(join(dir, 'gate'))?.tier).toBe('important');
  });
  it('an explicit --tier wins over the failed row', () => {
    // submit-retry --tier rest runs inside the rest status dir (nightly-rest-retry-routing), so the failed row it sees lives there
    failed('important', 'rest');
    failed('important');
    expect(main(['submit-retry', '--tier', 'rest'], retryDeps())).toBe(0);
    expect(readStatus(join(dir, 'gate', 'rest'))?.tier).toBe('rest');
    expect(readStatus(join(dir, 'gate'))).toMatchObject({ state: 'not-run', tier: 'important' }); // important status untouched
  });
});

describe('nightly status tier', () => {
  it('old rows without a tier read as full; a bad tier is invalid', () => {
    const old = pendingStatus(SHA, 'r', 't');
    expect(tierOf(old)).toBe('full');
    expect(validateStatus(old)).toMatchObject({ state: 'pending', sha: SHA });
    expect(validateStatus(pendingStatus(SHA, 'r', 't', undefined, 'important'))?.tier).toBe('important');
    expect(validateStatus({ ...old, tier: 'x' })).toBeUndefined();
  });
  it('compares the previous total only within the same tier', () => {
    const lines = [{ counts: { total: 1500 } }, { tier: 'important', counts: { total: 700 } }].map((r) => JSON.stringify(r));
    expect(prevTotalFromHistory(lines)).toBe(1500);
    expect(prevTotalFromHistory(lines, 'important')).toBe(700);
    expect(prevTotalFromHistory(lines, 'rest')).toBeUndefined();
  });
});
