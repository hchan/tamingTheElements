import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { diedBeforeReport, exitHint, namedKill,printFailureSummary, summaryFromJsonText } from '../../tools/ci/e2e-failure-detail';
import { briefLine, describeStatus, finishStatus, parseResults, pendingStatus, validateStatus, refWhere, type NightlyStatus, type TestRef } from '../../tools/ci/nightly-status';
import { morningReport } from '../../tools/ci/nightly-fix-logic-report';
import { redact } from '../../tools/ci/redact';
import { parseFailureDetail } from '../../tools/ci/pc-gate-logic';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
const fdDirs: string[] = [];
const fdDir = (): string => { const d = mkdtempSync(join(scratchRoot(), 'tte-fd-')); fdDirs.push(d); return d; };
afterAll(() => { for (const d of fdDirs) rmSync(d, { recursive: true, force: true }); });

const fixture = readFileSync(join(__dirname, '../fixtures/e2e/playwright-red.json'), 'utf8');
const id = (s: string): string => s;

describe('e2e failure detail wiring', () => {
  it('summaryFromJsonText shows spec file:line and the first error', () => {
    const s = summaryFromJsonText(fixture);
    expect(s).toContain('FAILED menu.spec.ts:42 opens settings');
    expect(s).toContain('expect(locator).toBeVisible()');
    expect(summaryFromJsonText('not json')).toBe('');
    expect(summaryFromJsonText('{"suites":[]}')).toBe('');
    const skipped = (tags: string[]): string => JSON.stringify({ suites: [{ file: 'a.spec.ts', specs: [{ title: 'boots', tags, tests: [{ status: 'skipped' }] }] }] });
    expect(summaryFromJsonText(skipped(['smoke']))).toContain('skipped @smoke: a.spec.ts > boots');
    expect(summaryFromJsonText(skipped(['smoke']))).toContain('e2e failures: 1 (1 skipped @smoke)');
    expect(summaryFromJsonText(skipped([]))).toBe('');
  });

  it('printFailureSummary prints on a red exit only', () => {
    const dir = fdDir();
    const f = join(dir, 'r.json');
    writeFileSync(f, fixture);
    let out = '';
    const err = { write: (x: string): void => { out += x; } };
    expect(printFailureSummary(0, { PLAYWRIGHT_JSON_OUTPUT_FILE: f }, dir, 0, err)).toBe(false);
    expect(printFailureSummary(1, { PLAYWRIGHT_JSON_OUTPUT_FILE: f }, dir, 0, err)).toBe(true);
    expect(out).toContain('menu.spec.ts:42');
  });

  it('printFailureSummary on exit 0 prints only skipped @smoke tests', () => {
    const dir = fdDir();
    const f = join(dir, 'r.json');
    const run = (json: string, code = 0): string => {
      writeFileSync(f, json);
      let out = '';
      printFailureSummary(code, { PLAYWRIGHT_JSON_OUTPUT_FILE: f }, dir, 0, { write: (x: string): void => { out += x; } });
      return out;
    };
    const skipped = (tags: string[]): string => JSON.stringify({ suites: [{ file: 'a.spec.ts', specs: [{ title: 'boots', tags, tests: [{ status: 'skipped' }] }] }] });
    expect(run(skipped(['smoke']))).toContain('skipped @smoke: a.spec.ts > boots');
    expect(run(skipped([]))).toBe('');
    expect(run('{"suites":[]}')).toBe('');
  });

  it('parseResults keeps line and first error; Do next lines carry them', () => {
    const r = parseResults(JSON.parse(fixture));
    expect(r.failed[0]).toMatchObject({ file: 'menu.spec.ts', line: 42 });
    expect(refWhere((r.failed[0] as TestRef))).toContain('menu.spec.ts:42 Error: expect(locator).toBeVisible()');
    expect(briefLine((r.failed[0] as TestRef))).toContain('menu.spec.ts:42');
    const st: NightlyStatus = { schema: 1, state: 'red', sha: 'a'.repeat(40), rawId: 'raw-1', startedAt: '2026-11-29T00:00:00Z', finishedAt: '2026-11-29T01:00:00Z', exit: 1, ranOn: '', failed: r.failed, flaky: [], unrecorded: r.failed, reason: '' };
    const now = Date.parse('2026-11-29T02:00:00Z');
    const lines = morningReport({ status: st, fix: undefined, push: undefined, nowMs: now });
    expect(lines.slice(lines.indexOf('Do next:')).join('\n')).toContain('menu.spec.ts:42, first error: Error: expect(locator).toBeVisible()');
    expect(describeStatus(st, now).join('\n')).toContain('error: Error: expect(locator)');
  });

  it('pc-gate parseFailureDetail stores the summary heading and its first error', () => {
    const log = ['e2e failures: 1', '', 'FAILED menu.spec.ts:42 opens settings', '  attempts: 1 (no retry)', '  error:', '    Error: expect(locator).toBeVisible()', '  artifacts: none'].join('\n');
    const d = parseFailureDetail(log, id);
    expect(d).toContain('FAILED menu.spec.ts:42 opens settings');
    expect(d.some((l) => l.includes('error: Error: expect(locator).toBeVisible()'))).toBe(true);
  });

  describe('died before report', () => {
    const log = [...Array.from({ length: 30 }, (_, i) => `line ${String(i + 1)}`), 'ssh user@10.1.2.3 failed', 'Killed'].join('\n');
    const lines = diedBeforeReport({ exit: 137, logText: log, freeRamMb: 812.4, freeDiskGb: 3.2, scrub: redact });

    it('names the cause, exit hint, RAM, disk and the last 20 redacted lines', () => {
      const t = lines.join('\n');
      expect(lines[0]).toContain('died before report');
      expect(t).toContain('SIGKILL');
      expect(t).toContain('Mac free RAM: 812 MB, free disk: 3 GB');
      expect(lines.filter((l) => l.startsWith('    '))).toHaveLength(20);
      expect(t).toContain('Killed');
      expect(t).not.toContain('line 12');
      expect(t).not.toContain('10.1.2.3');
    });

    it('knows the PC job exit codes and labels the RAM line as the Mac\'s', () => {
      expect(exitHint(93)).not.toContain('unrecognised');
      expect(exitHint(93)).toContain('job lost');
      for (const c of [92, 95, 96, 97, 98, 99]) expect(exitHint(c)).not.toContain('unrecognised');
      expect(exitHint(95)).toContain('busy');
      expect(exitHint(42)).toBe('42 = unrecognised, see the log tail');
      expect(lines.join('\n')).toContain('Mac free RAM');
    });

    it('names who killed a PC job from its "job end" line (rc 143 with ample PC RAM is an outside SIGTERM, not RAM)', () => {
      const end = (rc: number, mb: number): string => `x\njob end rc=${String(rc)} after 7757s MemAvailable=${String(mb)}MB disk_free=612GB`;
      const t = diedBeforeReport({ exit: 93, logText: end(143, 21967), freeRamMb: 425, scrub: redact }).join('\n');
      expect(t).toContain('killed: SIGTERM from outside the job after 7757s, PC MemAvailable 21967 MB');
      expect(namedKill(end(143, 425))).toBe('killed: SIGTERM after 7757s with ram floor 425MB<4096MB on the PC');
      expect(namedKill(end(124, 9000))).toContain('killed: wall-clock cap');
      expect(namedKill(end(93, 500))).toContain('killed: ram sampler');
      expect(namedKill('no end line')).toBeUndefined();
    });

    it('printFailureSummary prints it on a red exit with no report', () => {
      const dir = fdDir();
      let out = '';
      const err = { write: (x: string): void => { out += x; } };
      expect(printFailureSummary(137, {}, dir, 0, err, () => lines)).toBe(true);
      expect(out).toContain('died before report');
      expect(printFailureSummary(137, {}, dir, 0, err)).toBe(false);
    });

    it('nightly status with no results stores and shows the cause, and survives validation', () => {
      const prev = pendingStatus('a'.repeat(40), 'raw-1', '2026-11-29T00:00:00Z');
      const st = finishStatus(prev, 137, undefined, [], '2026-11-29T01:00:00Z', '', undefined, undefined, undefined, lines);
      expect(validateStatus(JSON.parse(JSON.stringify(st)))?.diedBeforeReport).toEqual(lines);
      const text = describeStatus(st, Date.parse('2026-11-29T02:00:00Z')).join('\n');
      expect(text).toContain('died before report');
      expect(text).toContain('SIGKILL');
    });
  });
});

describe('nightly status died tail printed once', () => {
  const at = Date.parse('2026-11-29T02:00:00Z');
  const prev = pendingStatus('a'.repeat(40), 'raw-1', '2026-11-29T00:00:00Z');
  it('collect tail lines already in the died block are not repeated', () => {
    const tail = ['boom one', 'boom two'];
    const died = ['died before report: no Playwright JSON report was written', '  exit: 137', '  last 2 log lines:', ...tail.map((l) => `    ${l}`)];
    const st = finishStatus(prev, 137, undefined, [], '2026-11-29T01:00:00Z', '', undefined, undefined, tail, died);
    const text = describeStatus(st, at);
    expect(text.filter((l) => l.trim() === 'boom one')).toHaveLength(1);
    expect(text.filter((l) => l.trim() === 'boom two')).toHaveLength(1);
    expect(text.join('\n')).not.toContain('collect stderr tail');
  });
  it('collect lines absent from the died block are still shown', () => {
    const st = finishStatus(prev, 137, undefined, [], '2026-11-29T01:00:00Z', '', undefined, undefined, ['only collect'], ['died before report: x']);
    expect(describeStatus(st, at).join('\n')).toContain('only collect');
  });
});
