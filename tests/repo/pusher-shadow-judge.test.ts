import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { shadowEvidenceLine, shadowJudge, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const TREE = 'b'.repeat(40);
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'pusher-shadow-judge-'));
};
const row = (check: EvidenceRow['check']): EvidenceRow => ({ sha: SHA, tree: TREE, check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l' });
const ledger = (rows: EvidenceRow[]): string => {
  const p = join(scratch(), 'evidence.jsonl');
  for (const r of rows) appendEvidence(r, p);
  return p;
};
const deps = (o: Partial<PusherDeps> = {}, stdout = `${TREE}\n`): PusherDeps => ({
  env: {}, repo: '.', leaseDir: 'unused', run: () => ({ code: 0, stdout, stderr: '' }), now: () => 0, sleep: () => Promise.resolve(), hardStopMs: 0, ...o,
});

describe('shadowJudge', () => {
  it('is undefined without evidencePath and never runs git', () => {
    const run: PusherDeps['run'] = () => { throw new Error('must not run'); };
    expect(shadowJudge(deps({ run }), SHA)).toBeUndefined();
    expect(shadowEvidenceLine(deps({ run }), SHA)).toBeUndefined();
  });
  it('allows when both checks have full ok evidence', () => {
    const j = shadowJudge(deps({ evidencePath: ledger([row('gate-commit'), row('e2e-full')]) }), SHA);
    expect(j).toEqual({ line: 'evidence (shadow): would allow this push', verdict: 'allow', reasons: [], tree: TREE });
  });
  it('refuses with the reasons joined after the exact prefix', () => {
    const j = shadowJudge(deps({ evidencePath: ledger([]) }), SHA);
    expect(j?.verdict).toBe('refuse');
    expect(j?.reasons.length).toBeGreaterThan(0);
    expect(j?.line).toBe(`evidence (shadow): would refuse: ${j?.reasons.join('; ') ?? ''}`);
    expect(j?.line.startsWith('evidence (shadow): would refuse: gate-commit: no evidence for ')).toBe(true);
    expect(j?.tree).toBe(TREE);
  });
  it('reports an unknown tree without reading the ledger', () => {
    const j = shadowJudge(deps({ evidencePath: join(scratch(), 'missing.jsonl') }, '\n'), SHA);
    expect(j).toEqual({ line: 'evidence (shadow): tree unknown, not judged', verdict: 'unknown', reasons: [], tree: '' });
  });
  it('reports unavailable and does not throw when git throws', () => {
    const run: PusherDeps['run'] = () => { throw new Error('boom'); };
    const j = shadowJudge(deps({ evidencePath: ledger([]), run }), SHA);
    expect(j).toEqual({ line: 'evidence (shadow): unavailable (boom)', verdict: 'unavailable', reasons: ['boom'], tree: '' });
  });
  it('reports unavailable when the ledger cannot be read, keeping the tree', () => {
    const j = shadowJudge(deps({ evidencePath: scratch() }), SHA);
    expect(j?.verdict).toBe('unavailable');
    expect(j?.line.startsWith('evidence (shadow): unavailable (')).toBe(true);
    expect(j?.tree).toBe(TREE);
  });
  it('uses a pre-resolved tree instead of running git, and an error there is unavailable', () => {
    const run: PusherDeps['run'] = () => { throw new Error('must not run'); };
    const p = ledger([row('gate-commit'), row('e2e-full')]);
    expect(shadowJudge(deps({ evidencePath: p, run }), SHA, { tree: TREE })?.verdict).toBe('allow');
    expect(shadowJudge(deps({ evidencePath: p, run }), SHA, { error: new Error('earlier') })?.line).toBe('evidence (shadow): unavailable (earlier)');
  });
});
