import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { GATE_REDS_FILE, readTaken, takeGateReds } from '../../tools/ci/nightly-fix-gate-reds';
import type { PcRun } from '../../tools/ci/pc-run';
import { LEDGER_FILE, upsert } from '../../tools/ci/pc-run-ledger';
import { dir, useHarness } from './nightly-fix-harness';

const item = (runId: string): Record<string, unknown> => ({ runId, sha: 'f'.repeat(40), failing: [], suspect: { from: null, to: 'f'.repeat(40), count: 1 }, logPath: null, takenAt: 't' });
const red = (runId: string): PcRun => ({
  runId, kind: 'gate', sha: 'f'.repeat(40), lastGreenSha: null, suspect: { from: null, to: 'f'.repeat(40), count: 1 },
  machine: 'pc', verdict: 'red', code: 1, failing: [], logPath: null, stage: null, next: 'fix', finishedAt: '2026-11-30T10:00:00.000Z',
});

describe('readTaken', () => {
  useHarness();
  let sd = '';
  let err: MockInstance<typeof process.stderr.write>;
  beforeEach(() => {
    sd = join(dir, 'taken');
    mkdirSync(sd, { recursive: true });
    err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });
  afterEach(() => { err.mockRestore(); });

  it('a missing file is an empty set', () => {
    expect(readTaken(sd)).toEqual([]);
  });
  it('a valid file returns its items, dropping entries without a string runId', () => {
    writeFileSync(join(sd, GATE_REDS_FILE), JSON.stringify([item('a'), item('b'), { runId: 5 }]));
    expect(readTaken(sd).map((i) => i.runId)).toEqual(['a', 'b']);
  });
  it('a corrupt file reads as empty today (replicated)', () => {
    writeFileSync(join(sd, GATE_REDS_FILE), '[{"runId":"a",');
    expect(readTaken(sd)).toEqual([]);
    writeFileSync(join(sd, GATE_REDS_FILE), '{"runId":"a"}');
    expect(readTaken(sd)).toEqual([]);
  });
  it('a corrupt file is visible on stderr', () => {
    writeFileSync(join(sd, GATE_REDS_FILE), '[{"runId":"a",');
    readTaken(sd);
    expect(err).toHaveBeenCalled();
  });
  it('a corrupt taken file is kept aside before the rewrite', () => {
    writeFileSync(join(sd, GATE_REDS_FILE), '[{"runId":"old",');
    upsert(join(sd, LEDGER_FILE), red('old'));
    takeGateReds(sd, 'now', { TTE_PUSH_READ_LEGACY: '1' });
    const raw = readFileSync(join(sd, GATE_REDS_FILE), 'utf8');
    const aside = readdirSync(sd).filter((n) => n.startsWith(`${GATE_REDS_FILE}.corrupt-`));
    expect(aside).toHaveLength(1);
    expect(readFileSync(join(sd, aside[0] ?? ''), 'utf8')).toBe('[{"runId":"old",');
    expect(raw).toContain('old');
  });
});
