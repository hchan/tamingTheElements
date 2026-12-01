import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { appendRun, foldRuns, gateHistory, MAX_LINE_BYTES, nightlyHistory, readRuns, rotate, runsPath, type RunRow } from '../../tools/ci/run-ledger';

import { appendRunSafe } from '../../tools/ci/run-ledger-safe';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/run-ledger-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});
let n = 0;
const fresh = (): string => join(scratch, `d${String(n++)}`);
const row = (over: Partial<RunRow> = {}): RunRow => ({
  v: 1, runId: 'r1', event: 'start', kind: 'gate', machine: 'pc', sha: 'a'.repeat(40), startedAt: '2026-12-01T00:00:00.000Z', ...over,
});

describe('run ledger', () => {
  it('skips a torn last line and repairs it on the next append', () => {
    const d = fresh();
    appendRun(d, row(), 'darwin');
    appendFileSync(runsPath(d), '{"v":1,"runId":"torn","ev');
    expect(readRuns(d)).toHaveLength(1);
    appendRun(d, row({ runId: 'r2' }), 'darwin');
    expect(readRuns(d).map((r) => r.runId)).toEqual(['r1', 'r2']);
    expect(readFileSync(runsPath(d), 'utf8').endsWith('\n')).toBe(true);
  });

  it('keeps every line of 2 concurrent processes x 200 appends parseable', async () => {
    const d = fresh();
    const script = join(scratch, 'child.ts');
    writeFileSync(script, `import { appendRun } from ${JSON.stringify(join(ROOT, 'tools/ci/run-ledger'))};
const [dir, tag] = process.argv.slice(2) as [string, string];
for (let i = 0; i < 200; i++) appendRun(dir, { v: 1, runId: tag + String(i), event: 'end', kind: 'e2e', machine: 'mac', sha: 'b'.repeat(40), startedAt: 'x', reason: 'y'.repeat(300) }, 'darwin');
`);
    const child = (tag: string): Promise<number | null> => new Promise((res) => {
      spawn('corepack', ['pnpm', 'exec', 'tsx', script, d, tag], { cwd: ROOT, stdio: 'ignore' }).on('close', res);
    });
    const codes = await Promise.all([child('a'), child('b')]);
    expect(codes).toEqual([0, 0]);
    expect(readFileSync(runsPath(d), 'utf8').split('\n').filter(Boolean)).toHaveLength(400);
    expect(readRuns(d)).toHaveLength(400);
  }, 120_000);

  it('later rows win in fold and notes merge', () => {
    const folded = foldRuns([
      row({ reason: 'first', note: { ack: 'x' } }),
      row({ event: 'end', endedAt: '2026-12-01T00:05:00.000Z', verdict: 'red', reason: 'second', note: { briefSlug: 's' } }),
      row({ event: 'note', note: { ack: 'y' } }),
    ]);
    expect(folded).toHaveLength(1);
    expect(folded[0]).toMatchObject({ verdict: 'red', reason: 'second', endedAt: '2026-12-01T00:05:00.000Z', note: { ack: 'y', briefSlug: 's' }, events: ['start', 'end', 'note'] });
    expect(gateHistory(folded)[0]).toMatchObject({ state: 'red', jobId: 'r1' });
    const nh = nightlyHistory(foldRuns([row({ runId: 'n', kind: 'e2e', lane: 'full', event: 'end', endedAt: '2026-12-01T00:10:00.000Z', verdict: 'ok', code: 0 })]));
    expect(nh[0]).toMatchObject({ schema: 1, state: 'pass', exit: 0, durationMs: 600000 });
  });

  it('refuses a non-darwin append', () => {
    const d = fresh();
    expect(() => { appendRun(d, row(), 'linux'); }).toThrow(/Mac-only/);
    expect(existsSync(runsPath(d))).toBe(false);
  });

  it('rotates on month change and reads two months', () => {
    const d = fresh();
    appendRun(d, row({ runId: 'old', startedAt: '2026-11-30T23:00:00.000Z' }), 'darwin');
    expect(rotate(d, new Date('2026-11-30T23:30:00.000Z'))).toBeNull();
    expect(rotate(d, new Date('2026-12-01T00:30:00.000Z'))).toBe('runs-2026-11.jsonl');
    expect(existsSync(runsPath(d))).toBe(false);
    appendRun(d, row({ runId: 'new' }), 'darwin');
    expect(readRuns(d).map((r) => r.runId)).toEqual(['new']);
    expect(readRuns(d, { months: 2 }).map((r) => r.runId)).toEqual(['old', 'new']);
  });

  it('caps a line under 4 KB by truncating failing and reason', () => {
    const d = fresh();
    appendRun(d, row({ failing: Array.from({ length: 30 }, (_, i) => `${String(i)}${'f'.repeat(900)}`), reason: 'r'.repeat(9000) }), 'darwin');
    const line = readFileSync(runsPath(d), 'utf8').split('\n')[0] ?? '';
    expect(Buffer.byteLength(line)).toBeLessThan(MAX_LINE_BYTES);
    expect(readRuns(d)[0]?.failing?.length ?? 0).toBeLessThanOrEqual(10);
  });

  it('appendRunSafe swallows a throw and logs one stderr line', () => {
    const d = fresh();
    mkdirSync(d, { recursive: true });
    const file = join(d, 'not-a-dir');
    writeFileSync(file, '');
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(() => {
        appendRunSafe(join(file, 'sub'), row({ runId: 'boom' }));
      }).not.toThrow();
      expect(err).toHaveBeenCalledTimes(1);
      expect(String(err.mock.calls[0]?.[0])).toContain('run-ledger: append failed (gate boom)');
    } finally {
      err.mockRestore();
    }
  });
});
