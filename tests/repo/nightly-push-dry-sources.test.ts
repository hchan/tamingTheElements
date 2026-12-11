import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FixDeps } from '../../tools/ci/nightly-fix-types';
import { DRY_DIR_REL, dryPush, main } from '../../tools/ci/nightly-push-dry';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { appendRun, RUNS_FILE } from '../../tools/ci/run-ledger';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');

describe('nightly:push --dry-run sources', () => {
  let dir: string;
  let out: string;
  let env0: Record<string, string>;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-push-dry-src-'));
    mkdirSync(join(dir, 'gate'), { recursive: true });
    const st = finishStatus(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 30, 23, 0, 0).toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify({ ...st, finishedAt: new Date(2026, 10, 30, 23, 10, 0).toISOString() }));
    // A ledger-only PC gate red on the tested sha (no pc-runs.jsonl row).
    appendRun(join(dir, 'gate'), { v: 1, runId: 'g-red', event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', sha: SHA, startedAt: '2026-11-30T22:00:00.000Z', endedAt: '2026-11-30T22:10:00.000Z', verdict: 'red', code: 1 }, 'darwin');
    out = '';
    env0 = {};
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const deps = (): FixDeps => ({
    env: env0,
    repo: dir,
    statusDir: join(dir, 'gate'),
    now: () => new Date(2026, 10, 30, 23, 30, 0),
    sleep: () => undefined,
    out: (s) => { out += s; },
    err: () => undefined,
    run: (cmd, args) => {
      const line = `${cmd} ${args.join(' ')}`;
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', 1);
      if (line === 'git rev-parse main') return ok(`${SHA}\n`);
      if (line === `git rev-list --count origin/main..${SHA}`) return ok('2\n');
      if (line.includes('--git-common-dir')) return ok(`${join(dir, 'real-common')}\n`);
      return ok();
    },
  });

  it('copies runs.jsonl into the dry dir', () => {
    dryPush(deps());
    expect(readFileSync(join(dir, DRY_DIR_REL, RUNS_FILE), 'utf8')).toContain('g-red');
  });
  it('compare (default) sees the ledger-only red; --source legacy ignores it and does not touch process.env', () => {
    dryPush(deps());
    expect(out).toContain('WOULD NOT PUSH');
    out = '';
    expect(main(['--dry-run', '--source', 'legacy'], deps())).toBe(0);
    expect(out).toContain('WOULD PUSH ccccccc');
    expect(process.env['TTE_PUSH_READ_LEGACY']).toBeUndefined();
    expect(env0['TTE_PUSH_READ_LEGACY']).toBeUndefined();
  });
  it('--source ledger runs the real ledger mode (ledger red blocks; env copy only)', () => {
    expect(main(['--dry-run', '--source', 'ledger'], deps())).toBe(0);
    expect(out).toContain('WOULD NOT PUSH');
    expect(out).toContain('mode ledger');
    expect(process.env['TTE_PUSH_READ_LEDGER']).toBeUndefined();
    expect(env0['TTE_PUSH_READ_LEDGER']).toBeUndefined();
  });
  it('--source with a bad value exits 2', () => {
    expect(main(['--dry-run', '--source', 'bogus'], deps())).toBe(2);
  });
  it('--compare-sources prints one line per source and the disagree line', () => {
    expect(main(['--dry-run', '--compare-sources'], deps())).toBe(0);
    expect(out).toContain('DRY RUN source legacy: green ccccccc pushed yes');
    expect(out).toMatch(/DRY RUN source compare: \S+ ccccccc pushed no/);
    expect(out).toContain('push source disagree');
    expect(out).not.toContain('WOULD PUSH');
  });
  it('--compare-sources without a ledger red prints no disagree line', () => {
    rmSync(join(dir, 'gate', RUNS_FILE));
    main(['--dry-run', '--compare-sources'], deps());
    expect(out).not.toContain('push source disagree');
  });
});
