import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { shadowEvidenceLine, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const S = fakeSha('a');
const B = fakeSha('b');
const TREE = 'b'.repeat(40);
const row = (sha: string, check: EvidenceRow['check'], over: Partial<EvidenceRow> = {}): EvidenceRow =>
  ({ sha, tree: TREE, check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l', ...over });

function line(rows: EvidenceRow[]): string | undefined {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'shadow-reverify-'));
  const path = join(dir, 'evidence.jsonl');
  for (const r of rows) appendEvidence(r, path);
  const d: PusherDeps = {
    env: {}, repo: '.', leaseDir: join(dir, 'locks'), now: () => 0, sleep: () => Promise.resolve(), hardStopMs: 0,
    run: () => ({ code: 0, stdout: `${TREE}\n`, stderr: '' }), evidencePath: path,
  };
  return shadowEvidenceLine(d, S);
}

describe('pusher shadow line with a red-spec re-verify', () => {
  it('would allow', () => {
    expect(line([row(S, 'gate-commit'), row(B, 'e2e-full', { verdict: 'red' }),
      row(S, 'e2e-specs', { coverage: 'partial', reverifyOf: B, specs: ['a.spec.ts'] })])).toBe('evidence (shadow): would allow this push');
  });
  it('would refuse when the re-verify is red', () => {
    expect(line([row(S, 'gate-commit'), row(B, 'e2e-full', { verdict: 'red' }),
      row(S, 'e2e-specs', { verdict: 'red', coverage: 'partial', reverifyOf: B })])).toContain('would refuse');
  });
});
