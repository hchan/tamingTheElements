import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isEvidenceOnly } from '../../tools/ci/merge-queue-evidence-only';

describe('isEvidenceOnly', () => {
  it('accepts notes under ideas/in-progress and ideas/done only', () => {
    expect(isEvidenceOnly(['ideas/in-progress/a.md', 'ideas/done/b.md'])).toBe(true);
  });
  it('rejects code, brainstorm paths and an empty diff', () => {
    expect(isEvidenceOnly(['ideas/done/a.md', 'tools/ci/x.ts'])).toBe(false);
    expect(isEvidenceOnly(['ideas/brainstorm/a.md'])).toBe(false);
    expect(isEvidenceOnly([])).toBe(false);
  });
  it('merge-queue skips the rc=19 check for evidence-only branches', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    expect(src).toMatch(/isEvidenceOnly\(changed\)\s*\?\s*undefined\s*:\s*ideaNotMovedMessage/);
  });
});
