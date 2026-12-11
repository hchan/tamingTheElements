import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { caseAMarkerPath, caseAUsedTonight } from '../../tools/ci/nightly-case-a';
import { appendRun } from '../../tools/ci/run-ledger';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const NOW = new Date('2026-12-01T02:00:00.000Z');
const row = (at: string) => ({ v: 1 as const, runId: `case-a-${at}`, kind: 'precheck' as const, event: 'note' as const, machine: 'mac' as const, sha: SHA, startedAt: at, note: { taken: 'case-a' } });

describe('caseAUsedTonight reads marker or ledger', () => {
  let dir: string;
  beforeEach(() => { mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'case-a-src-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('ledger row without marker is true', () => {
    appendRun(dir, row('2026-12-01T00:00:00.000Z'), 'darwin');
    expect(caseAUsedTonight(dir, NOW, {})).toBe(true);
  });
  it('TTE_PUSH_READ_LEGACY=1 ignores the ledger', () => {
    appendRun(dir, row('2026-12-01T00:00:00.000Z'), 'darwin');
    expect(caseAUsedTonight(dir, NOW, { TTE_PUSH_READ_LEGACY: '1' })).toBe(false);
  });
  it('old ledger row (over 20 h) is false', () => {
    appendRun(dir, row('2026-11-29T00:00:00.000Z'), 'darwin');
    expect(caseAUsedTonight(dir, NOW, {})).toBe(false);
  });
  it('marker alone is true in both modes; nothing is false', () => {
    expect(caseAUsedTonight(dir, NOW, {})).toBe(false);
    writeFileSync(caseAMarkerPath(dir), JSON.stringify({ schema: 1, sha: SHA, at: '2026-12-01T01:00:00.000Z' }));
    expect(caseAUsedTonight(dir, NOW, {})).toBe(true);
    expect(caseAUsedTonight(dir, NOW, { TTE_PUSH_READ_LEGACY: '1' })).toBe(true);
  });
});
