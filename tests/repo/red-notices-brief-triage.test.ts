import { describe, expect, it } from 'vitest';
import { briefText, triageLine, type RedNotice } from '../../tools/ci/red-notices';
import type { TriageResult } from '../../tools/ci/red-triage';

const notice = (over: Partial<RedNotice> = {}): RedNotice => ({ id: 'r1', at: '2026-12-15T10:00:00Z', sha: 'abc1234', failed: ['a.test.ts', 'b.spec.ts'], acked: false, redmain: false, ...over });

describe('briefText', () => {
  it('lists id, sha, time and each failing file', () => {
    const t = briefText(notice());
    expect(t).toContain('red r1 seen at abc1234 on 2026-12-15T10:00:00Z');
    expect(t).toContain('- a.test.ts\n- b.spec.ts');
    expect(t).toContain('Acceptance:');
  });
  it('mentions redmain:fix only for a redmain notice', () => {
    expect(briefText(notice())).not.toContain('redmain:fix');
    expect(briefText(notice({ redmain: true }))).toContain('redmain:fix already owns this red');
  });
});

describe('triageLine', () => {
  const base = { class: 'regression', suspects: [], ideaSlug: 'red-x', brief: '' } as unknown as TriageResult;
  it('names the top suspect with a 7-char sha', () => {
    const r = { ...base, suspects: [{ sha: '1234567890', subject: 'Break it' }, { sha: 'ffffffffff', subject: 'other' }] } as unknown as TriageResult;
    expect(triageLine(r)).toBe('triage regression: top suspect 1234567 Break it; idea red-x');
  });
  it('says no suspect when there are none', () => {
    expect(triageLine(base)).toBe('triage regression: no suspect; idea red-x');
  });
});
