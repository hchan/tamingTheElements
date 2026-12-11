import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type FixDeps } from '../../tools/ci/nightly-fix';
import { lockPath } from '../../tools/ci/nightly-fix-state';
import { earlyExitStatus, pushStatusPath, readPushStatus, type PushStatus } from '../../tools/ci/nightly-push';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const NOW = (): Date => new Date(2026, 10, 20, 2, 0, 0);

describe('collect-and-fix early exits write (or leave) the push status reason', () => {
  let dir: string;
  let gate: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'push-reason-main-'));
    gate = join(dir, 'gate');
    mkdirSync(gate, { recursive: true });
    writeFileSync(join(gate, 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const deps = (run: FixDeps['run']): FixDeps => ({ env: {}, repo: dir, statusDir: gate, now: NOW, sleep: () => undefined, out: () => undefined, err: () => undefined, run });
  const quiet: FixDeps['run'] = () => ({ code: 1, stdout: '', stderr: '' });
  const fixStatus = (): { state: string; blockers: string[] } => JSON.parse(readFileSync(join(gate, 'nightly-fix-status.json'), 'utf8')) as { state: string; blockers: string[] };

  it('lock held: exit 0, the holder owns the status (a fresh pushed:true is untouched, nothing is written when none exists)', () => {
    writeFileSync(lockPath(gate), 'other run\n');
    expect(main(['collect-and-fix'], deps(quiet))).toBe(0);
    expect(existsSync(pushStatusPath(gate))).toBe(false);
    const holder: PushStatus = { ...earlyExitStatus(SHA, 'x', NOW().toISOString()), pushed: true, blockers: [], reason: 'pushed' };
    writeFileSync(pushStatusPath(gate), JSON.stringify(holder));
    expect(main(['collect-and-fix'], deps(quiet))).toBe(0);
    expect(readPushStatus(gate)).toMatchObject({ pushed: true, reason: 'pushed' });
    expect(existsSync(lockPath(gate))).toBe(true);
  });
  it('an exception: exit 1, reason starts "nightly job threw:", fix status needs-human, lock released', () => {
    const boom: FixDeps['run'] = () => {
      throw new Error('boom');
    };
    expect(main(['collect-and-fix'], deps(boom))).toBe(1);
    expect(readPushStatus(gate)).toMatchObject({ pushed: false });
    expect(readPushStatus(gate)?.reason).toMatch(/^nightly job threw: .*boom/);
    expect(fixStatus().state).toBe('needs-human');
    expect(existsSync(lockPath(gate))).toBe(false);
  });
  const writeFix = (finishedAt: string): void => {
    writeFileSync(join(gate, 'nightly-fix-status.json'), JSON.stringify({ schema: 1, state: 'needs-human', sha: SHA, finishedAt, pushed: false, results: [], blockers: ['fix blocker X'] }));
  };
  it('a fix loop that pushes nothing and wrote no push status: its blocker becomes the one-line reason', () => {
    writeFix(NOW().toISOString());
    main(['collect-and-fix'], deps(quiet));
    expect(readPushStatus(gate)).toMatchObject({ pushed: false, reason: 'fix blocker X' });
  });
  it('a fix status left over from an earlier night is not used as tonight\'s reason', () => {
    writeFix(new Date(2026, 10, 19, 2, 0, 0).toISOString());
    main(['collect-and-fix'], deps(quiet));
    const r = readPushStatus(gate)?.reason ?? '';
    expect(r).not.toContain('fix blocker X');
    expect(r).not.toContain('\n');
    expect(r).not.toBe('');
  });
});
