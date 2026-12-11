import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claudeCheckStep, fixDryRunStep, LINE_MAX, PRECHECK_PREFIX, recordPrecheckBlockers } from '../../tools/ci/nightly-collect-precheck';
import { readFixStatus, writeFixStatus } from '../../tools/ci/nightly-fix-state';
import type { FixDeps, FixRun } from '../../tools/ci/nightly-fix-types';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const OLD = new Date(2026, 10, 20, 1, 0, 0);
const FRESH = new Date(2026, 10, 20, 2, 30, 0);
const NOT_BEFORE = new Date(2026, 10, 20, 2, 0, 0).toISOString();
const SCRATCH = join(process.cwd(), '.scratch', 'precheck-test');

let dir: string;
let out: string;
let clock: Date;
let reply: FixRun;
let seen: { cmd: string; args: readonly string[] }[];

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'd-'));
  out = '';
  clock = FRESH;
  seen = [];
  reply = { code: 0, stdout: 'fine\n', stderr: '' };
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const deps = (): FixDeps => ({
  env: {}, repo: dir, statusDir: dir, now: () => clock,
  run: (cmd, args) => { seen.push({ cmd, args }); return reply; },
  out: (s) => { out += s; }, err: () => undefined, sleep: () => undefined,
});

describe('precheck steps', () => {
  it('logs OK and returns no blockers on success', () => {
    expect(claudeCheckStep(deps())).toEqual([]);
    expect(out).toBe('nightly:precheck claude-check: OK fine\n');
    expect(seen[0]?.args.join(' ')).toContain('nightly-claude-check.ts');
  });
  it('fix-dry-run runs nightly:fix --dry-run', () => {
    expect(fixDryRunStep(deps())).toEqual([]);
    expect(seen[0]?.args).toEqual(['pnpm', 'nightly:fix', '--dry-run']);
    expect(out).toContain('nightly:precheck fix-dry-run: OK');
  });
  it('logs FAILED with the last non-empty output line and returns a precheck: blocker', () => {
    reply = { code: 1, stdout: 'first\n  the real reason  \n\n', stderr: 'ignored' };
    expect(claudeCheckStep(deps())).toEqual([`${PRECHECK_PREFIX} claude-check failed: the real reason`]);
    expect(out).toBe('nightly:precheck claude-check: FAILED the real reason\n');
  });
  it('keeps the trailing [claude-env keys] suffix of a long line and stays bounded', () => {
    const suffix = ' [claude-env keys: AZURE_CLIENT_ID, ANTHROPIC_MODEL; AZURE_CONFIG_DIR: set]';
    const long = `${'CredentialUnavailableError azureADTokenProvider '.repeat(9)}${suffix}`;
    expect(long.length).toBeGreaterThan(400);
    reply = { code: 1, stdout: `${long}\n`, stderr: '' };
    const b = claudeCheckStep(deps())[0] ?? '';
    const line = b.slice(b.indexOf('failed: ') + 'failed: '.length);
    expect(line.endsWith(suffix)).toBe(true);
    expect(line.length).toBeLessThanOrEqual(LINE_MAX);
    expect(line.startsWith('CredentialUnavailableError')).toBe(true);
  });
  it('falls back to stderr, then to the exit code and the timeout note', () => {
    reply = { code: 2, stdout: '', stderr: 'boom' };
    expect(fixDryRunStep(deps())[0]).toContain('failed: boom');
    reply = { code: 3, stdout: '', stderr: '' };
    expect(fixDryRunStep(deps())[0]).toContain('failed: exit 3');
    reply = { code: 0, stdout: '', stderr: '', timedOut: true };
    expect(fixDryRunStep(deps())[0]).toContain('exit 0 (timed out)');
  });
  it('a timed-out run with exit 0 still fails', () => {
    reply = { code: 0, stdout: 'late', stderr: '', timedOut: true };
    expect(claudeCheckStep(deps())).toHaveLength(1);
  });
  it('redacts secrets and home paths in the log and the blocker', () => {
    reply = { code: 1, stdout: 'ANTHROPIC_API_KEY=sk-ant-secretvalue12345 at /Users/someone/x', stderr: '' };
    const b = claudeCheckStep(deps());
    expect(b.join(' ') + out).not.toContain('secretvalue');
    expect(b.join(' ') + out).not.toContain('/Users/someone');
    expect(b[0]).toContain('<redacted>');
  });
});

describe('recordPrecheckBlockers', () => {
  it('does nothing without blockers', () => {
    recordPrecheckBlockers(deps(), SHA, [], NOT_BEFORE);
    expect(readFixStatus(dir)).toBeUndefined();
  });
  it('writes a new needs-human status when none exists', () => {
    recordPrecheckBlockers(deps(), SHA, ['precheck: x failed: y'], NOT_BEFORE);
    const s = readFixStatus(dir);
    expect(s?.state).toBe('needs-human');
    expect(s?.pushed).toBe(false);
    expect(s?.sha).toBe(SHA);
    expect(s?.blockers).toEqual(['precheck: x failed: y']);
  });
  it('writes a new needs-human status when the existing one predates this run', () => {
    clock = OLD;
    writeFixStatus(deps(), 'a'.repeat(40), [], true, ['old blocker'], 'fixed-pushed');
    clock = FRESH;
    recordPrecheckBlockers(deps(), SHA, ['precheck: x failed: y'], NOT_BEFORE);
    const s = readFixStatus(dir);
    expect(s?.state).toBe('needs-human');
    expect(s?.sha).toBe(SHA);
    expect(s?.blockers).toEqual(['precheck: x failed: y']);
  });
  it('merges into a fresh status: keeps sha, state, pushed; precheck blockers first, old ones deduped', () => {
    writeFixStatus(deps(), 'a'.repeat(40), [], true, ['old blocker', 'precheck: x failed: y'], 'fixed-pushed');
    recordPrecheckBlockers(deps(), SHA, ['precheck: x failed: y', 'precheck: z failed: w'], NOT_BEFORE);
    const s = readFixStatus(dir);
    expect(s?.sha).toBe('a'.repeat(40));
    expect(s?.state).toBe('fixed-pushed');
    expect(s?.pushed).toBe(true);
    expect(s?.blockers).toEqual(['precheck: x failed: y', 'precheck: z failed: w', 'old blocker']);
  });
});
