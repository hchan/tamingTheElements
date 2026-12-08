import { describe, expect, it } from 'vitest';
import { BLOCKING_ENV, PUSH_ARGS, extractFailures, noPushEnv, parseTriage, scrub, triage } from '../../tools/ci/nightly-fix-logic-claude';

describe('nightly-fix-logic-claude (uncovered pure parts)', () => {
  it('BLOCKING_ENV and PUSH_ARGS are exact: a plain, unforced push of HEAD to main', () => {
    expect(BLOCKING_ENV).toEqual(['CI', 'TTE_E2E_LOCAL', 'TTE_ALLOW_MAC_E2E']);
    expect(PUSH_ARGS).toEqual(['push', 'origin', 'HEAD:main']);
    expect(PUSH_ARGS.some((a) => /force|^-f$|^\+/.test(a))).toBe(false);
  });

  it('triage: exact reasons per branch, forbidden paths win over everything', () => {
    const base = { round: 2, forbidden: [] as string[], agent: 'fixed' as const, diffEmpty: false, rerunExit: 0 };
    expect(triage({ ...base, forbidden: ['a', 'b'], agent: 'needs-human' })).toEqual({ outcome: 'needs-human', reason: 'diff touched forbidden paths: a, b' });
    expect(triage({ ...base, agent: 'needs-human' })).toEqual({ outcome: 'needs-human', reason: 'the agent judged it needs a human' });
    expect(triage(base)).toEqual({ outcome: 'fixed', reason: 'green on re-run after the fix' });
    expect(triage({ ...base, diffEmpty: true }).reason).toBe('green on re-run with no code change (candidate known-red; the coordinator acks it)');
    expect(triage({ ...base, rerunExit: 1, noProgress: true }).reason).toBe('no progress: round 2 left the same diff or the same first error as the round before');
    expect(triage({ ...base, rerunExit: 1 })).toEqual({ outcome: 'retry', reason: 'still red' });
    // a green re-run beats noProgress
    expect(triage({ ...base, noProgress: true }).outcome).toBe('fixed');
  });

  it('parseTriage: non-string reason becomes empty, bad JSON and trailing text give none', () => {
    expect(parseTriage('TRIAGE: {"verdict":"fixed","reason":5}')).toEqual({ verdict: 'fixed', reason: '' });
    expect(parseTriage('TRIAGE: {"verdict":"needs-human","reason":"x"}  ')).toEqual({ verdict: 'needs-human', reason: 'x' });
    expect(parseTriage('TRIAGE: {not json}')).toEqual({ verdict: 'none', reason: '' });
    expect(parseTriage('TRIAGE: {"verdict":"fixed"} trailing')).toEqual({ verdict: 'none', reason: '' });
  });

  it('noPushEnv drops credentials and every GIT_* var, keeps the rest, then adds the fixed block', () => {
    const e = noPushEnv({ PATH: '/bin', FOO: 'x', GIT_DIR: 'd', GIT_CONFIG_COUNT: '9', SSH_AUTH_SOCK: 's', UNSET: undefined });
    expect(e).toEqual({ PATH: '/bin', FOO: 'x', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:', TTE_CPU_SLOT_SKIP: '1' });
  });

  it('scrub: strips ANSI and replaces posix and Windows absolute paths, keeps urls and relative paths', () => {
    expect(scrub('\u001b[31mfail\u001b[0m at /opt/x/y.ts:3')).toBe('fail at <path>:3');
    expect(scrub('C:\\Users\\a\\b.ts broke')).toBe('<path> broke');
    expect(scrub('see tests/e2e/a.spec.ts')).toBe('see tests/e2e/a.spec.ts');
  });

  it('extractFailures: last failed/timedOut result wins, trace file name only, nested suites, error fallback', () => {
    const json = {
      suites: [
        {
          file: 'outer.spec.ts',
          specs: [
            {
              title: 'a',
              tests: [{ results: [
                { status: 'failed', errors: [{ message: 'first' }] },
                { status: 'timedOut', error: { message: 'second' }, attachments: [{ name: 'video', path: 'v.webm' }, { name: 'trace', path: 'C:\\r\\t\\trace.zip' }] },
              ] }],
            },
            { title: 'passes', tests: [{ results: [{ status: 'passed' }] }] },
          ],
          suites: [{ specs: [{ title: 'b', tests: [{ results: [{ status: 'failed', errors: [{ message: 'x'.repeat(2000) }] }] }] }] }],
        },
      ],
    };
    const out = extractFailures(json, [
      { file: 'outer.spec.ts', title: 'a' },
      { file: 'outer.spec.ts', title: 'b' },
      { file: 'outer.spec.ts', title: 'passes' },
    ]);
    expect(out[0]).toEqual({ file: 'outer.spec.ts', title: 'a', message: 'second', tracePath: 'trace.zip' });
    expect(out[1]?.message).toBe('x'.repeat(1500));
    expect(out[1]?.tracePath).toBe('');
    expect(out[2]).toEqual({ file: 'outer.spec.ts', title: 'passes', message: '(no error text in the collected results)', tracePath: '' });
    expect(extractFailures(null, [{ file: 'f', title: 't' }])[0]?.tracePath).toBe('');
  });
});
