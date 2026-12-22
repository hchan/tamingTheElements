import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCheckBuilderResult, runWithResultFile, writeCheckBuilderResult } from '../../tools/ci/check-builder-result';

const OUT = 'gate: submitted job-7 for abc\ngate ran on: PC (job 7, cpu-short lane) -> exit 1\n';

describe('check:builder result file', () => {
  it('records sha, exit, the gate ran on line, job id and finish time', () => {
    const r = buildCheckBuilderResult('abc123', 1, OUT, new Date('2026-12-20T10:00:00Z'));
    expect(r).toEqual({ sha: 'abc123', exit: 1, gateRanOn: 'gate ran on: PC (job 7, cpu-short lane) -> exit 1', jobId: 'job-7', finishedAt: '2026-12-20T10:00:00.000Z' });
  });
  it('uses nulls when the run printed neither line', () => {
    const r = buildCheckBuilderResult('s', 9, 'branch is behind\n', new Date(0));
    expect(r.gateRanOn).toBeNull();
    expect(r.jobId).toBeNull();
  });
  it('writes the file even when main fails or throws', async () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'cbr-'));
    const f = join(dir, 'sub', 'r.json');
    expect(await runWithResultFile(() => { void process.stdout.write(OUT); return Promise.resolve(1); }, f)).toBe(1);
    const j = JSON.parse(readFileSync(f, 'utf8')) as { exit: number; jobId: string };
    expect(j.exit).toBe(1);
    expect(j.jobId).toBe('job-7');
    expect(await runWithResultFile(() => Promise.reject(new Error('boom')), f)).toBe(1);
    expect(JSON.parse(readFileSync(f, 'utf8'))).toMatchObject({ exit: 1, jobId: null });
    writeCheckBuilderResult(f, buildCheckBuilderResult('x', 0, '', new Date(0)));
    expect(readdirSync(join(dir, 'sub'))).toEqual(['r.json']);
  });
});
