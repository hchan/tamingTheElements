import { describe, expect, it } from 'vitest';
import { classify, failuresFromJson, knownMatch, meaning, renderFailureSummary, renderMarkdown, skippedSmokeFromJson, skippedSmokeLines, stressCommand, verdict } from '../../tools/ci/e2e-report';
import type { RunInfo, RunRow } from '../../tools/ci/e2e-report';

const row = (o: Partial<RunRow> = {}): RunRow => ({
  file: 'tests/e2e/menu.spec.ts', line: 12, title: 'opens the menu', tags: [], tier: 'P1', outcome: 'unexpected', attempts: 2,
  lastStep: 'waiting on: click at menu.spec.ts:14', error: 'Error: expected 1 got 2', trace: 'test-results/a/trace.zip', consoleErrors: [], ...o,
});
const info: RunInfo = { sha: 'abcdef0123', lane: 'short', jobId: 'j1', durationMs: 65000, workers: 2, retries: 1, startedAt: 's', endedAt: 'e', status: 'failed' };
const cls = (rows: RunRow[], known: { file: string; titleIncludes: string }[] = []) => rows.map((r) => classify(r, known, []));

describe('verdict', () => {
  it('P0 new repeating -> BLOCKED', () => { expect(verdict(cls([row({ tier: 'P0' })]), 'failed').word).toBe('BLOCKED'); });
  it('P1 flaky -> PUSH OK', () => { expect(verdict(cls([row({ outcome: 'flaky' })]), 'passed').word).toBe('PUSH OK'); });
  it('P2 new repeating -> PUSH OK', () => { expect(verdict(cls([row({ tier: 'P2' })]), 'failed').word).toBe('PUSH OK'); });
  it('P0 known -> PUSH OK', () => {
    const k = [{ file: 'menu.spec.ts', titleIncludes: 'opens' }];
    expect(verdict(cls([row({ tier: 'P0' })], k), 'failed').word).toBe('PUSH OK');
  });
  it('single attempt (full lane) -> HOLD', () => { expect(verdict(cls([row({ attempts: 1 })]), 'failed').word).toBe('HOLD'); });
  it('interrupted or empty -> NO VERDICT', () => {
    expect(verdict(cls([row({ outcome: 'expected' })]), 'interrupted').word).toBe('NO VERDICT');
    expect(verdict([], 'passed').word).toBe('NO VERDICT');
  });
});

describe('known matching', () => {
  it('matches known-red by basename and title substring', () => {
    expect(knownMatch(row(), [{ file: 'menu.spec.ts', titleIncludes: 'menu' }], [])).toBe('tools/ci/known-red.json');
    expect(knownMatch(row(), [{ file: 'other.spec.ts', titleIncludes: 'menu' }], [])).toBe('');
  });
  it('matches an ideas file naming spec and title', () => {
    const ideas = [{ path: 'ideas/brainstorm/x.md', text: 'menu.spec.ts opens the menu is red' }];
    expect(knownMatch(row(), [], ideas)).toBe('ideas/brainstorm/x.md');
    expect(knownMatch(row({ title: 'other' }), [], ideas)).toBe('');
  });
});

const att = (name: string, extra: object = {}) => ({ name, path: `test-results/x/${name}.bin`, ...extra });
const fixture = {
  suites: [{ file: 'a.spec.ts', suites: [], specs: [
    { title: 'assert fails', file: 'a.spec.ts', line: 7, tests: [{ status: 'unexpected', results: [
      { status: 'failed', error: { message: 'Error: expect(received).toBe(1)\nExpected: 1\nReceived: 2\nl4\nl5\nl6 extra' }, attachments: [att('trace'), att('screenshot')] },
      { status: 'failed', error: { message: 'x' }, attachments: [] }] }] },
    { title: 'times out', file: 'a.spec.ts', line: 20, tests: [{ status: 'unexpected', results: [
      { status: 'timedOut', error: { message: 'Test timeout of 30000ms exceeded.' }, attachments: [att('video')], stderr: [{ text: 'warn one\nwarn two\n' }] }] }] },
    { title: 'page error', file: 'a.spec.ts', line: 30, tests: [{ status: 'unexpected', results: [
      { status: 'failed', error: { message: 'boom at 10.1.2.3' }, attachments: [att('pageerror', { body: 'TypeError: x is undefined' }), att('console', { body: 'console.error: bad' })] }] }] },
    { title: 'flaky pass', file: 'a.spec.ts', line: 40, tests: [{ status: 'flaky', results: [
      { status: 'failed', error: { message: 'first try' }, attachments: [] }, { status: 'passed', attachments: [] }] }] },
    { title: 'fine', file: 'a.spec.ts', line: 50, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] },
  ] }],
};

describe('failure detail summary', () => {
  const details = failuresFromJson(fixture);
  it('parses only failed and flaky tests with spec line, error cap, artifacts and retries', () => {
    expect(details.map((d) => d.title)).toEqual(['assert fails', 'times out', 'page error', 'flaky pass']);
    expect(details[0]).toMatchObject({ file: 'a.spec.ts', line: 7, attempts: 2, passedOnRetry: false });
    expect(details[0]?.errorLines).toHaveLength(5);
    expect(details[0]?.artifacts).toEqual(['test-results/x/trace.bin', 'test-results/x/screenshot.bin']);
    expect(details[1]?.consoleErrors).toEqual(['warn one', 'warn two']);
    expect(details[2]?.pageErrors).toEqual(['TypeError: x is undefined']);
    expect(details[3]).toMatchObject({ passedOnRetry: true, attempts: 2 });
  });
  it('renders cause, artifacts, rerun command, redaction and the ran-on line', () => {
    const s = renderFailureSummary(details, { ranOn: 'e2e ran on: pc' });
    expect(s).toContain('FAILED a.spec.ts:7 assert fails');
    expect(s).toContain('Expected: 1');
    expect(s).not.toContain('l6 extra');
    expect(s).toContain('FLAKY a.spec.ts:40 flaky pass');
    expect(s).toContain('(passed on retry)');
    expect(s).toContain('page errors:');
    expect(s).toContain('boom at <addr>');
    expect(s).toContain("rerun: pnpm e2e -- --grep 'assert fails' a.spec.ts");
    expect(s.endsWith('e2e ran on: pc')).toBe(true);
  });
  it('reports a run with no reporter summary as its own cause with the log tail', () => {
    const s = renderFailureSummary([], { finished: false, logTail: 'Killed\nlast line' });
    expect(s).toContain('RUN ENDED WITHOUT A REPORTER SUMMARY');
    expect(s).toContain('last line');
  });
  it('renderMarkdown shows multi-line errors and artifacts', () => {
    const c = cls([row({ errorLines: ['l1', 'l2'], artifacts: ['shot.png'] })]);
    const md = renderMarkdown(c, info, verdict(c, 'failed'));
    expect(md).toContain('  l2');
    expect(md).toContain('- artifacts: shot.png');
  });
});

describe('markdown', () => {
  it('starts with the VERDICT line and lists tiers and run details', () => {
    const c = cls([row(), row({ outcome: 'expected', title: 'ok', tier: 'P0' })]);
    const md = renderMarkdown(c, info, verdict(c, 'failed'));
    expect(md.split('\n')[0]).toMatch(/^VERDICT: HOLD|^VERDICT: BLOCKED/);
    expect(md).toContain('- commit: abcdef0');
    expect(md).toContain('| P0 | 1 | 0 | 0 | 0 |');
    expect(md).toContain('what this means:');
  });
  it('quotes the stress command for titles with quotes and regex characters', () => {
    expect(stressCommand(row({ title: "it's (a) test" }))).toBe(`pnpm e2e:flake --repeat 20 --grep 'it'\\''s \\(a\\) test' tests/e2e/menu.spec.ts`);
  });
  it('redacts addresses and strips ANSI in the error', () => {
    const e = `${String.fromCharCode(27)}[31mfail at 10.1.2.3 in /Users/bob/x${String.fromCharCode(27)}[0m`;
    const c = cls([row({ error: e })]);
    const md = renderMarkdown(c, info, verdict(c, 'failed'));
    expect(md).toContain('fail at <addr> in ~/x');
    expect(md).not.toContain('bob');
  });
  it('meaning is plain for each case', () => {
    expect(meaning(classify(row({ tier: 'P0' }), [], []))).toContain('fix or revert');
    expect(meaning(classify(row({ outcome: 'flaky' }), [], []))).toContain('flaky');
  });
});

describe('skipped smoke flag', () => {
  it('flags a skipped @smoke row and counts it in the failure summary and markdown', () => {
    const rows = [row({ outcome: 'skipped', tags: ['@smoke'], title: 'boots' }), row({ outcome: 'expected' })];
    expect(skippedSmokeLines(rows)).toEqual(['skipped @smoke: menu.spec.ts > boots']);
    const json = { suites: [{ file: 'menu.spec.ts', specs: [{ title: 'boots', tags: ['smoke'], tests: [{ status: 'skipped' }] }] }] };
    const lines = skippedSmokeFromJson(json);
    expect(lines).toEqual(['skipped @smoke: menu.spec.ts > boots']);
    const txt = renderFailureSummary([], { skippedSmoke: lines });
    expect(txt).toContain('e2e failures: 1 (1 skipped @smoke)');
    expect(txt).toContain('skipped @smoke: menu.spec.ts > boots');
    expect(renderMarkdown(cls(rows), info, verdict(cls(rows), 'passed'))).toContain('skipped @smoke: menu.spec.ts > boots');
  });
  it('gives no flag and no count for a skipped non-smoke row', () => {
    const rows = [row({ outcome: 'skipped', tags: [], title: 'polish' })];
    expect(skippedSmokeLines(rows)).toEqual([]);
    const json = { suites: [{ file: 'menu.spec.ts', specs: [{ title: 'polish', tags: [], tests: [{ status: 'skipped' }] }] }] };
    expect(skippedSmokeFromJson(json)).toEqual([]);
    expect(renderFailureSummary([], { skippedSmoke: [] })).toContain('e2e failures: 0');
    expect(renderMarkdown(cls(rows), info, verdict(cls(rows), 'passed'))).not.toContain('skipped @smoke');
  });
});
