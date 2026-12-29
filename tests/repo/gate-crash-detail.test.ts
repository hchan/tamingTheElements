/** A gate step that died (Node heap limit, signal) is named as such by every first-failure parser; a real finding still wins. */
import { describe, expect, it } from 'vitest';
import { firstFailingTest as ledgerFirst } from '../../tools/ci/builder-gate-ledger';
import { firstFailure } from '../../tools/ci/check-pc';
import { runStepAsync } from '../../tools/ci/gate';
import { withCrashLine } from '../../tools/ci/gate-fast';
import { buildGateSummary, crashLine, logCrashes } from '../../tools/ci/gate-pure';
import { redDetail, redDetailFromReport } from '../../tools/ci/gate-result';
import { analyzeFailure, parseFailureDetail } from '../../tools/ci/pc-gate-failure';

const OOM = 'lint: ran out of memory (Node heap limit), no lint finding';
const ESC = String.fromCharCode(27);
const id = (s: string): string => s;

/** Excerpt of the PC job log of 2026-12-29 (lines as the job printed them). */
const LINT_OUT = [
  '<--- Last few GCs --->',
  'FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory',
  '----- Native stack trace -----',
  ' 1: 0xe48c12 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [node]',
  'undefined',
  ' ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command was killed with SIGABRT (Aborted): eslint .',
];
const JOB_LOG = [
  'gate:commit: lint + test (concurrent) ...',
  ...LINT_OUT.map((l) => `[lint] ${l}`),
  `[test]  ${ESC}[32m✓${ESC}[39m tests/repo/a.test.ts (3 tests)`,
  'gate:commit: size:check ...',
  'size:check: menu entry is Phaser-free and sim-free; no test hook in the bundle.',
  '  FAIL lint         237.3 s',
  '  ok   test         300 s',
  'gate:commit: FAIL in 599 s',
  ' ELIFECYCLE  Command failed with exit code 1.',
].join('\n');
const TSC = 'src/a/b.ts(12,5): error TS2322: nope';

describe('crashLine for one step', () => {
  it('names the heap limit, not the SIGABRT that follows it, through ANSI and the stage prefix', () => {
    expect(crashLine('lint', LINT_OUT.join('\n'))).toBe(OOM);
    expect(crashLine('lint', LINT_OUT.map((l) => `[lint] ${ESC}[31m${l}${ESC}[39m`).join('\n'))).toBe(OOM);
    expect(crashLine('test', 'Error: Worker terminated due to reaching memory limit: JS heap out of memory')).toBe('test: ran out of memory (Node heap limit), no test finding');
  });
  it('names the signal from pnpm, from the step runner or from the exit code', () => {
    expect(crashLine('build', ' ELIFECYCLE  Command failed with signal "SIGKILL".')).toBe('build: killed by SIGKILL, no build finding');
    expect(crashLine('build', 'gate: build killed by SIGABRT')).toBe('build: killed by SIGABRT, no build finding');
    expect(crashLine('build', '', 137)).toBe('build: killed by SIGKILL, no build finding');
    expect(crashLine('build', 'plain output', 1)).toBeNull();
  });
  it('gives way to a real finding, and ignores the words quoted inside a line', () => {
    expect(crashLine('typecheck', `${TSC}\n${LINT_OUT.join('\n')}`)).toBeNull();
    expect(crashLine('lint', `/r/a.ts\n  7:3  error  no-undef  x\n${LINT_OUT.join('\n')}`)).toBeNull();
    expect(crashLine('test', "  12|  const s = 'FATAL ERROR: JavaScript heap out of memory';")).toBeNull();
  });
});

describe('every first-failure parser', () => {
  it('redDetail and the gate:fast report', () => {
    expect(redDetail('lint', LINT_OUT.join('\n'))).toBe(OOM);
    expect(redDetail('typecheck', `${TSC}\nCommand was killed with SIGABRT`)).toBe('typecheck src/a/b.ts:12');
    // only the last 40 lines are printed; the heap line is far above them, so gate:fast appends the reason to the block
    const out = [...LINT_OUT, ...Array<string>(60).fill(' 9: native frame')].join('\n');
    const block = withCrashLine({ name: 'lint', code: 134, out });
    expect(redDetailFromReport(`${block}\n  FAIL lint          237 s\n`)).toBe(OOM);
  });
  it('the gate summary', () => {
    const s = buildGateSummary({ results: [{ name: 'lint', sec: 237, code: 1 }], tails: { lint: 'native frame' }, outputs: { lint: LINT_OUT.join('\n') }, totalSec: 1, head: 'h', finishedAt: '' });
    expect(s.steps[0]?.firstError).toBe('ran out of memory (Node heap limit), no lint finding');
  });
  it('whole job logs: the crashed stage only, never a stage the table shows ok', () => {
    expect(logCrashes(JOB_LOG)).toEqual([OOM]);
    // the sibling our own fail-fast (or a job cancel) stopped did not crash
    expect(logCrashes(`${JOB_LOG}\n[build]  ELIFECYCLE  Command failed with signal "SIGTERM".`)).toEqual([OOM]);
    // a gate:fast report: the raw pnpm line names no step, the crash line under it does
    expect(logCrashes(`--- lint ---\n ELIFECYCLE  Command failed with signal "SIGABRT".\n${OOM}\n`)).toEqual([OOM]);
    expect(logCrashes(`[test] Command was killed with SIGKILL\n  ok   test         300 s`)).toEqual([]);
    expect(logCrashes('gate:commit: build ...\n ELIFECYCLE  Command failed with signal "SIGKILL".')).toEqual(['build: killed by SIGKILL, no build finding']);
  });
  it('PC-gate red detail', () => {
    expect(parseFailureDetail(JOB_LOG, id)[0]).toBe(OOM);
    expect(analyzeFailure(JOB_LOG, 1, 'lint', null, id).detail[0]).toBe(OOM);
    const withTest = `${JOB_LOG}\n[test]  FAIL  tests/repo/x.test.ts > a\n[test]  ❯ tests/repo/x.test.ts:3:1`;
    const detail = analyzeFailure(withTest.replace('  ok   test ', '  FAIL test '), 1, 'test', null, id).detail;
    expect(detail[0]).toBe('FAIL tests/repo/x.test.ts:3 > a');
    expect(detail).toContain(OOM);
  });
  it('check:pc, where the steps have no prefix', () => {
    expect(firstFailure(LINT_OUT.join('\n'))).toBe(OOM);
    expect(firstFailure(`${LINT_OUT.join('\n')}\n${TSC}`)).toBe('src/a/b.ts:12');
  });
  it('the builder gate ledger line', () => {
    expect(ledgerFirst(JOB_LOG)).toBe(OOM);
    expect(ledgerFirst(`${JOB_LOG}\n[test]  ${ESC}[31mFAIL${ESC}[39m  tests/repo/x.test.ts > a`)).toBe(OOM); // a FAIL printed by a stage that passed is not a finding
    expect(ledgerFirst(`${JOB_LOG.replace('  ok   test ', '  FAIL test ')}\n[test]  FAIL  tests/repo/x.test.ts > a`)).toBe('tests/repo/x.test.ts > a');
  });
});

describe('the step runner keeps the signal', () => {
  it('a step that kills itself says which signal', async () => {
    const r = await runStepAsync(process.cwd(), 'lint', [], ['node', '-e', "process.kill(process.pid, 'SIGKILL')"]).done;
    expect(r.code).not.toBe(0);
    expect(crashLine('lint', r.out, r.code)).toBe('lint: killed by SIGKILL, no lint finding');
  });
});
