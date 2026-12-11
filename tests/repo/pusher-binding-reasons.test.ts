import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { bindingReasons, type PusherDeps, type ResolvedTree } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const TREE = 'b'.repeat(40);
const ok = { code: 0, stdout: '', stderr: '' };
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'pusher-binding-'));
};
const row = (check: EvidenceRow['check']): EvidenceRow => ({ sha: SHA, tree: TREE, check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l' });
const deps = (o: Partial<PusherDeps> = {}, stdout = `${TREE}\n`): PusherDeps => ({
  env: {}, repo: '.', leaseDir: 'unused', run: () => ({ ...ok, stdout }), now: () => 0, sleep: () => Promise.resolve(), hardStopMs: 0, ...o,
});
const ledger = (rows: EvidenceRow[]): string => {
  const p = join(scratch(), 'evidence.jsonl');
  for (const r of rows) appendEvidence(r, p);
  return p;
};

describe('bindingReasons', () => {
  it('is empty when binding is off, whatever the ledger says', () => {
    expect(bindingReasons(deps({ evidencePath: ledger([]) }), SHA)).toEqual([]);
    expect(bindingReasons(deps({ bindEvidence: false }), SHA)).toEqual([]);
  });
  it('names a missing evidencePath', () => {
    expect(bindingReasons(deps({ bindEvidence: true }), SHA)).toEqual(['evidence binding: evidencePath missing, cannot judge']);
  });
  it('names an unknown (empty) tree', () => {
    expect(bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([]) }, '\n'), SHA)).toEqual(['evidence binding: tree unknown, cannot judge']);
  });
  it('names a throwing rev-parse as a ledger read failure', () => {
    const run: PusherDeps['run'] = () => { throw new Error('boom'); };
    expect(bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([]), run }), SHA)).toEqual(['evidence binding: ledger read failed (boom)']);
  });
  it('rethrown resolved error is reported the same way, without calling rev-parse', () => {
    let calls = 0;
    const run: PusherDeps['run'] = () => { calls += 1; return ok; };
    const resolved: ResolvedTree = { error: new Error('earlier') };
    expect(bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([]), run }), SHA, resolved)).toEqual(['evidence binding: ledger read failed (earlier)']);
    expect(calls).toBe(0);
  });
  it('uses a resolved tree instead of rev-parse', () => {
    const p = ledger([row('gate-commit'), row('e2e-full')]);
    const run: PusherDeps['run'] = () => { throw new Error('must not run'); };
    expect(bindingReasons(deps({ bindEvidence: true, evidencePath: p, run }), SHA, { tree: TREE })).toEqual([]);
  });
  it('is empty when both checks have ok evidence', () => {
    expect(bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([row('gate-commit'), row('e2e-full')]) }), SHA)).toEqual([]);
  });
  it('lists missing evidence in order gate-commit then e2e-full', () => {
    const r = bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([]) }), SHA);
    expect(r).toEqual([`gate-commit: no evidence for ${SHA.slice(0, 9)}`, `e2e-full: no evidence for ${SHA.slice(0, 9)}`]);
  });
  it('lists only the failing check', () => {
    const r = bindingReasons(deps({ bindEvidence: true, evidencePath: ledger([row('gate-commit'), { ...row('e2e-full'), verdict: 'red' }]) }), SHA);
    expect(r).toEqual(['e2e-full: verdict red']);
  });
  it('puts an unreadable ledger first', () => {
    const p = ledger([row('gate-commit')]);
    writeFileSync(p, `not json\n${JSON.stringify(row('gate-commit'))}\n`);
    const r = bindingReasons(deps({ bindEvidence: true, evidencePath: p }), SHA);
    expect(r[0]).toMatch(/^evidence ledger unreadable: .*:1$/);
    expect(r.slice(1)).toEqual(['e2e-full: no evidence for ' + SHA.slice(0, 9)]);
  });
});
