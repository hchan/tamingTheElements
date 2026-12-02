import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { runsFrom, tableText } from '../../tools/ci/e2e-runs';
import { localStamp } from '../../tools/ci/pc-greens';
import { tail } from '../../tools/ci/run-ledger-verify';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/ledger-stamps-os-offset-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

const END = '2026-12-01T02:00:00.000Z';
const hourOf = (stamp: string): number => Number(/(\d{2}):\d{2}/.exec(stamp)?.[1]);
const shifted = (offsetMin: number): string => localStamp(END, offsetMin);

describe('ledger stamps use the OS clock offset', () => {
  it('e2e-runs table shifts the stamps by the offset', () => {
    const line = JSON.stringify({ schema: 1, state: 'pass', sha: 'a'.repeat(40), rawId: '', startedAt: END, finishedAt: END, ranOn: 'pc', failed: [], flaky: [], unrecorded: [] });
    const rep = runsFrom([line], new Date('2026-12-01T12:00:00.000Z'));
    expect(tableText(rep, 60)).toContain(shifted(60));
    expect(tableText(rep, 0)).toContain(shifted(0));
    expect(hourOf(shifted(60))).toBe((hourOf(shifted(0)) + 1) % 24);
  });
  it('ledger-verify tail shifts the stamps by the offset', () => {
    writeFileSync(join(scratch, 'runs.jsonl'), `${JSON.stringify({ v: 1, runId: 'g1', sha: 'a'.repeat(40), event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', startedAt: END, endedAt: END, verdict: 'ok' })}\n`);
    expect(tail(scratch, { offsetMin: 60 }).join('\n')).toContain(shifted(60));
    expect(tail(scratch, { offsetMin: 0 }).join('\n')).toContain(shifted(0));
  });
});
