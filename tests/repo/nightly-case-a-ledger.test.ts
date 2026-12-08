import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { caseAMarkerPath, writeCaseAMarker } from '../../tools/ci/nightly-case-a';
import { fakeSha } from './helpers/fake-sha';

const appended = vi.hoisted(() => [] as { dir: string; row: Record<string, unknown> }[]);
vi.mock('../../tools/ci/run-ledger', async (orig) => {
  const real = await orig<typeof import('../../tools/ci/run-ledger')>();
  return { ...real, appendRun: (dir: string, row: Record<string, unknown>) => { appended.push({ dir, row }); } };
});

const SHA = fakeSha('c');

describe('writeCaseAMarker dual-writes the run ledger', () => {
  let dir: string;
  beforeEach(() => { appended.length = 0; mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'case-a-ledger-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('appends one precheck note row and leaves the marker file as before', () => {
    const now = new Date('2026-12-01T02:00:00.000Z');
    writeCaseAMarker(dir, SHA, now);
    expect(appended).toHaveLength(1);
    expect(appended[0]?.dir).toBe(dir);
    expect(appended[0]?.row).toMatchObject({
      v: 1, runId: 'case-a-2026-12-01T02:00:00.000Z', kind: 'precheck', event: 'note', machine: 'mac',
      sha: SHA, startedAt: '2026-12-01T02:00:00.000Z', note: { taken: 'case-a' },
    });
    expect(readFileSync(caseAMarkerPath(dir), 'utf8')).toBe(`${JSON.stringify({ schema: 1, sha: SHA, at: now.toISOString() })}\n`);
  });
});
