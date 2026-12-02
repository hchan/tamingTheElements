import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PcRun } from '../../tools/ci/pc-run';
import { acquireLease, releaseLease } from '../../tools/ci/lease';
import { LEDGER_LEASE, LEDGER_LEASE_TTL_MS, LEDGER_MAX, ack, readLedger, recordMacRun, unseen, upsert } from '../../tools/ci/pc-run-ledger';

const run = (id: string, extra: Partial<PcRun> = {}): PcRun => ({
  runId: id, kind: 'gate', sha: 'abc', lastGreenSha: null, suspect: { from: null, to: 'abc', count: 0 }, machine: 'pc',
  verdict: 'ok', code: 0, failing: [], logPath: null, stage: null, next: 'none', finishedAt: '2026-11-30T00:00:00Z', ...extra,
});

let dir = '';
let file = '';
beforeEach(() => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  dir = mkdtempSync(join(process.cwd(), '.scratch', 'ledger-'));
  file = join(dir, 'tte-gate', 'pc-runs.jsonl');
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('pc-run-ledger', () => {
  it('upserting the same runId twice leaves one row', () => {
    upsert(file, run('a'));
    upsert(file, run('a', { verdict: 'red' }));
    const rows = readLedger(file);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.verdict).toBe('red');
    expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(1);
  });
  it('keeps the newest 500', () => {
    for (let i = 0; i < LEDGER_MAX + 1; i++) upsert(file, run(`r${String(i)}`));
    const rows = readLedger(file);
    expect(rows).toHaveLength(LEDGER_MAX);
    expect(rows[0]?.runId).toBe('r1');
  });
  it('ack removes a row from unseen and survives re-upsert', () => {
    upsert(file, run('a'));
    upsert(file, run('b'));
    expect(ack(file, ['a'], 'T')).toBe(1);
    expect(unseen(file).map((r) => r.runId)).toEqual(['b']);
    upsert(file, run('a'));
    expect(unseen(file).map((r) => r.runId)).toEqual(['b']);
  });
});

describe('pc-run-ledger lease', () => {
  const hold = () => acquireLease(join(dir, 'tte-gate', 'locks'), LEDGER_LEASE, { ttlHard: LEDGER_LEASE_TTL_MS, heartbeatMs: LEDGER_LEASE_TTL_MS / 3 });
  it('upsert and ack refuse while another holder has the lease, losing no row', () => {
    upsert(file, run('a'));
    const held = hold();
    expect(held).not.toBeNull();
    expect(() => upsert(file, run('b'), 60)).toThrow(/lease held/);
    expect(() => ack(file, ['a'], 'now', 60)).toThrow(/lease held/);
    expect(readLedger(file).map((r) => r.runId)).toEqual(['a']);
    expect(unseen(file)).toHaveLength(1);
    if (held) releaseLease(held.lease);
    upsert(file, run('b'));
    expect(ack(file, ['a'], 'now')).toBe(1);
    expect(readLedger(file).map((r) => r.runId)).toEqual(['a', 'b']);
  });
  it('releases the lease after the write', () => {
    upsert(file, run('a'));
    const again = hold();
    expect(again).not.toBeNull();
    if (again) releaseLease(again.lease);
  });
});

describe('recordMacRun failure', () => {
  it('returns null and warns on stderr when the cwd does not exist', () => {
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(recordMacRun(join(dir, 'missing'), { kind: 'gate', verdict: 'ok', code: 0 })).toBeNull();
      const out = spy.mock.calls.map((c) => String(c[0])).join('');
      expect(out).toMatch(/WARN pc-run-ledger: Mac run not recorded: /);
    } finally { spy.mockRestore(); }
  });
});
