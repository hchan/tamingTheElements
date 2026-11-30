import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { printFailureSummary, summaryFromJsonText } from '../../tools/ci/e2e-failure-detail';
import { briefLine, describeStatus, parseResults, refWhere, type NightlyStatus, type TestRef } from '../../tools/ci/nightly-status';
import { morningReport } from '../../tools/ci/nightly-fix-logic-report';
import { parseFailureDetail } from '../../tools/ci/pc-gate-logic';

const fixture = readFileSync(join(__dirname, '../fixtures/e2e/playwright-red.json'), 'utf8');
const id = (s: string): string => s;

describe('e2e failure detail wiring', () => {
  it('summaryFromJsonText shows spec file:line and the first error', () => {
    const s = summaryFromJsonText(fixture);
    expect(s).toContain('FAILED menu.spec.ts:42 opens settings');
    expect(s).toContain('expect(locator).toBeVisible()');
    expect(summaryFromJsonText('not json')).toBe('');
    expect(summaryFromJsonText('{"suites":[]}')).toBe('');
  });

  it('printFailureSummary prints on a red exit only', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tte-fd-'));
    const f = join(dir, 'r.json');
    writeFileSync(f, fixture);
    let out = '';
    const err = { write: (x: string): void => { out += x; } };
    expect(printFailureSummary(0, { PLAYWRIGHT_JSON_OUTPUT_FILE: f }, dir, 0, err)).toBe(false);
    expect(printFailureSummary(1, { PLAYWRIGHT_JSON_OUTPUT_FILE: f }, dir, 0, err)).toBe(true);
    expect(out).toContain('menu.spec.ts:42');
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
});
