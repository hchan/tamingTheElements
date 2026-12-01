import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fix } from '../../tools/ci/nightly-fix';
import { openGateReds, takeGateReds } from '../../tools/ci/nightly-fix-gate-reds';
import type { PcRun } from '../../tools/ci/pc-run';
import { LEDGER_FILE, upsert } from '../../tools/ci/pc-run-ledger';
import { deps, dir, useHarness } from './nightly-fix-harness';

const row = (runId: string, over: Partial<PcRun> = {}): PcRun => ({
  runId, kind: 'gate', sha: 'f'.repeat(40), lastGreenSha: 'a'.repeat(40), suspect: { from: 'a'.repeat(40), to: 'f'.repeat(40), count: 3 },
  machine: 'pc', verdict: 'red', code: 1, failing: ['tests/repo/x.test.ts:12'], logPath: null, stage: null, next: 'fix', finishedAt: '2026-11-30T10:00:00.000Z', ...over,
});

describe('nightly fix takes PC gate reds from the ledger', () => {
  useHarness();
  it('lists an open gate red once per runId, not a resolved, green or e2e one', () => {
    const sd = join(dir, 'gate');
    mkdirSync(sd, { recursive: true });
    const f = join(sd, LEDGER_FILE);
    upsert(f, row('r1'));
    upsert(f, row('r2', { resolvedBy: 'abc' }));
    upsert(f, row('r3', { verdict: 'ok' }));
    upsert(f, row('r4', { kind: 'e2e-nightly' }));
    expect(takeGateReds(sd, 'now').map((i) => i.runId)).toEqual(['r1']);
    expect(takeGateReds(sd, 'later')).toEqual([]);
    upsert(f, row('r5'));
    expect(takeGateReds(sd, 'later').map((i) => i.runId)).toEqual(['r5']);
  });
  it('openGateReds keeps gate-fast reds', () => {
    expect(openGateReds([row('a', { kind: 'gate-fast' })])).toHaveLength(1);
  });
  it('a Mac red is not a fix item; a row without machine is', () => {
    expect(openGateReds([row('m', { machine: 'mac' })])).toEqual([]);
    const legacy: Partial<PcRun> = row('l');
    delete legacy.machine;
    expect(openGateReds([legacy as PcRun])).toHaveLength(1);
  });
  it('a fix run with no nightly red still prints the gate red as a work item, once', () => {
    const sd = join(dir, 'gate');
    mkdirSync(sd, { recursive: true });
    upsert(join(sd, LEDGER_FILE), row('r9'));
    const lines: string[] = [];
    const d = deps();
    const dd = { ...d, out: (s: string): void => { lines.push(s); d.out(s); } };
    fix(dd, false, {});
    fix(dd, false, {});
    expect(lines.filter((l) => l.includes('work item: gate red r9'))).toHaveLength(1);
  });
});
