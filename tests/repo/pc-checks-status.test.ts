import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatChecks, parseCheckLine, recordLine, type CheckRecord } from '../../tools/ci/pc-checks-status';
import { scratchDir } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = scratchDir('pc-checks-'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const ctx = { branch: 'worktree-agent-x', sha: 'abcdef1234567890', now: '2026-12-20T10:00:00.000Z' };
const read = (): CheckRecord => JSON.parse(readFileSync(join(dir, 'worktree-agent-x.json'), 'utf8')) as CheckRecord;

describe('pc-checks status file', () => {
  it('writes queued, running, then green with the ran-on line', () => {
    recordLine(dir, ctx, 'check:pc: submitted job-1 (tsc, eslint of changed files, vitest related; working tree snapshot)');
    expect(read()).toMatchObject({ branch: 'worktree-agent-x', sha: ctx.sha, jobId: 'job-1', submittedAt: ctx.now, state: 'queued', exitCode: null });
    recordLine(dir, ctx, 'check:pc: waiting for job-1: running, 60 s');
    expect(read().state).toBe('running');
    const ran = 'check:pc ran on: PC (job job-1, cpu-unit lane) -> exit 0';
    recordLine(dir, ctx, ran);
    expect(read()).toMatchObject({ state: 'green', exitCode: 0, ranOnLine: ran, submittedAt: ctx.now });
  });

  it('writes red for a failing exit and exit94 / exit95 for not-run results', () => {
    recordLine(dir, ctx, 'gate: submitted job-2 for abcdef1 (gate:commit of committed HEAD; uncommitted edits are not tested)');
    recordLine(dir, ctx, 'gate ran on: PC (job job-2, cpu-short lane) -> exit 1');
    expect(read()).toMatchObject({ state: 'red', exitCode: 1 });
    recordLine(dir, ctx, 'check:pc: submitted job-3 (x)');
    recordLine(dir, ctx, 'check:pc ran on: nowhere (PC job job-3 not run, raw exit 95) -> exit 94');
    expect(read()).toMatchObject({ jobId: 'job-3', state: 'exit94', exitCode: 94 });
    recordLine(dir, ctx, 'gate not run on the PC (job not run, exit 95); no Mac fallback, pass --mac to run it on the Mac');
    expect(read()).toMatchObject({ state: 'exit95', exitCode: 95 });
  });

  it('parses the green line from the ran-on text and ignores other lines', () => {
    expect(parseCheckLine('gate ran on: PC (job j9, cpu-short lane) -> exit 0')).toMatchObject({ jobId: 'j9', state: 'green', exitCode: 0 });
    expect(parseCheckLine('check:pc FIRST FAILURE: a.ts:3')).toBeNull();
  });

  it('flags STALE-QUEUED only for queued records over 30 minutes', () => {
    const rec = (branch: string, state: CheckRecord['state'], at: string): CheckRecord => ({ branch, sha: '1234567890', jobId: 'j', submittedAt: at, state, exitCode: null, ranOnLine: null });
    const now = Date.parse('2026-12-20T11:00:00.000Z');
    const lines = formatChecks([rec('old', 'queued', '2026-12-20T10:00:00.000Z'), rec('new', 'queued', '2026-12-20T10:45:00.000Z'), rec('run', 'running', '2026-12-20T09:00:00.000Z')], now);
    expect(lines).toEqual(['new 1234567 queued 15 min', 'old 1234567 queued 60 min STALE-QUEUED', 'run 1234567 running 120 min']);
  });
});
