import { describe, expect, it } from 'vitest';
import { describeStatus, errorExcerpt, EXCERPT_MAX, parseResults, validateStatus } from '../../tools/ci/nightly-status';

const msg = '\u001b[31mError: expect(received).toEqual(expected)\u001b[39m\n\n- Expected\n+ Received\n+ "console error: boom"';
const report = (status: string) => ({
  suites: [{ file: 'audio-mute.spec.ts', specs: [{ title: 'mutes', file: 'audio-mute.spec.ts', line: 25, tests: [{ status, results: [{ status: 'failed', error: { message: msg } }, { status: 'passed' }] }] }] }],
});
const base = { schema: 1, state: 'red', sha: 'a'.repeat(40), rawId: '', startedAt: 's', finishedAt: 'f', exit: 1, ranOn: '', unrecorded: [], reason: '' };

describe('nightly red keeps error text', () => {
  it('errorExcerpt strips ANSI, bounds length and returns undefined when empty', () => {
    expect(errorExcerpt(msg)).toContain('+ "console error: boom"');
    expect(errorExcerpt(msg)).not.toContain('\u001b');
    expect(errorExcerpt('x'.repeat(5000))).toHaveLength(EXCERPT_MAX);
    expect(errorExcerpt(undefined)).toBeUndefined();
  });
  it('parseResults keeps the excerpt on failed and flaky rows', () => {
    expect(parseResults(report('unexpected')).failed[0]?.excerpt).toContain('console error: boom');
    expect(parseResults(report('flaky')).flaky[0]?.excerpt).toContain('console error: boom');
  });
  it('old status files without excerpt still validate and print', () => {
    const input = { ...base, failed: [{ file: 'a', title: 't' }], flaky: [{ file: 'b', title: 'u' }] };
    const v = validateStatus(input);
    expect(v).toEqual(input);
    expect(describeStatus(v, 0).join('\n')).not.toContain('excerpt');
  });
  it('describeStatus prints the excerpt on one line for failed and flaky rows', () => {
    const r = parseResults(report('unexpected'));
    const f = parseResults(report('flaky'));
    const out = describeStatus(validateStatus({ ...base, failed: r.failed, flaky: f.flaky }), 0);
    expect(out.some((l) => l.startsWith('    excerpt: ') && l.includes('console error: boom'))).toBe(true);
    expect(out.some((l) => l.startsWith('    flaky ') && l.includes('console error: boom'))).toBe(true);
  });
});
