import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { explain, type EvidenceRow } from '../../tools/ci/evidence';
import { readEvidenceReclassified } from '../../tools/ci/evidence-reclassify';
import { describeStatus, finishStatus, pendingStatus, reclassifyStatus } from '../../tools/ci/nightly-status';

const SHA = 'c'.repeat(40);
const failed = [{ file: 'arcade-defence.spec.ts', title: 'defence wave 3' }];
// Collected while the failure was NOT recorded.
const stored = finishStatus(pendingStatus(SHA, 'raw', '2026-12-22T01:00:00Z'), 1, { passed: 10, failed, flaky: [] }, [], '2026-12-22T02:00:00Z', 'pc');
const recorded = [{ file: 'tests/e2e/arcade-defence.spec.ts', titleIncludes: 'defence wave' }];

let dir: string;
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'reclassify-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('read-time known-red reclassification', () => {
  it('status: a stored unrecorded failure that is now recorded reads as known-red only', () => {
    expect(stored.unrecorded).toHaveLength(1);
    const s = reclassifyStatus(stored, recorded);
    expect(s.unrecorded).toHaveLength(0);
    expect(s.counts?.knownRed).toBe(1);
    expect(describeStatus(s, Date.parse('2026-12-22T03:00:00Z'))[0]).toContain('0 not recorded as known-red');
  });
  it('status: a failure still unrecorded stays red', () => {
    const s = reclassifyStatus(stored, [{ file: 'tests/e2e/other.spec.ts', titleIncludes: 'x' }]);
    expect(s.unrecorded).toHaveLength(1);
    expect(describeStatus(s, Date.parse('2026-12-22T03:00:00Z'))[0]).toContain('1 not recorded as known-red');
  });

  const setup = (known: unknown[]): { path: string; repo: string } => {
    mkdirSync(join(dir, 'repo', 'tools', 'ci'), { recursive: true });
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'repo', 'tools/ci/known-red.json'), JSON.stringify({ entries: known }));
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(stored));
    const rows: EvidenceRow[] = [
      { sha: SHA, tree: 't', check: 'gate-commit', verdict: 'ok', coverage: 'full', ranOn: 'pc', at: '2026-12-22T02:00:00Z', logRef: 'x' },
      { sha: SHA, tree: 't', check: 'e2e-full', verdict: 'red', coverage: 'full', ranOn: 'pc', at: '2026-12-22T02:00:00Z', logRef: 'x' },
    ];
    const path = join(dir, 'gate', 'evidence.jsonl');
    writeFileSync(path, `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
    return { path, repo: join(dir, 'repo') };
  };
  it('evidence: a now-recorded red e2e-full row counts as known-red', () => {
    const { path, repo } = setup([{ file: 'arcade-defence.spec.ts', titleIncludes: 'defence wave' }]);
    expect(explain({ sha: SHA, tree: 't' }, readEvidenceReclassified(path, repo))).toEqual([]);
  });
  it('evidence: a still-unrecorded red row stays refused', () => {
    const { path, repo } = setup([]);
    expect(explain({ sha: SHA, tree: 't' }, readEvidenceReclassified(path, repo))).toEqual(['e2e-full: verdict red']);
  });
});
