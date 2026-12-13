import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseShadowRows, reportFile, shadowReport } from '../../tools/ci/evidence-shadow-report';

const dir = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'shadow-report-'));
};
const r = (verdict: string, at: string, reasons: string[] = []): string => JSON.stringify({ at, sha: 'a'.repeat(40), tree: 'b'.repeat(40), verdict, reasons, bound: false });

describe('evidence shadow report', () => {
  it('missing file prints no rows yet', () => {
    expect(reportFile(join(dir(), 'nope.jsonl'))).toEqual(['no shadow rows yet']);
  });
  it('summarises counts and the last time, one line per row', () => {
    const f = join(dir(), 's.jsonl');
    writeFileSync(f, `${[r('allow', 't1'), r('refuse', 't2', ['gate-commit: no evidence']), r('unknown', 't3'), r('unavailable', 't4', ['boom']), 'torn{'].join('\n')}\n`);
    const out = reportFile(f);
    expect(out).toHaveLength(5);
    expect(out[1]).toContain('refuse: gate-commit: no evidence');
    expect(out[4]).toBe('4 rows, 1 allow, 1 refuse, 2 unknown/unavailable; last at t4');
  });
  it('is pure over rows', () => {
    expect(shadowReport(parseShadowRows(''))).toEqual(['no shadow rows yet']);
  });
});

describe('evidence-shadow-report argv', () => {
  it('exits 2 on an unknown flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/evidence-shadow-report.ts', '--foo'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
  });
  it('exits 2 on a stray extra argument', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/evidence-shadow-report.ts', 'a', 'b', 'c'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
  });
});
