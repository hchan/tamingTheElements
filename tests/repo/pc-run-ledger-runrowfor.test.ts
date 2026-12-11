import { describe, expect, it } from 'vitest';
import { runRowFor } from '../../tools/ci/pc-run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

const base: PcRun = {
  runId: 'r1', kind: 'gate', sha: 'abc', lastGreenSha: null, suspect: { from: null, to: 'abc', count: 1 },
  machine: 'pc', verdict: 'red', code: 3, failing: ['a.ts:1'], logPath: 'logs/r1.log', stage: 'lint',
  next: 'fix', finishedAt: '2026-12-08T10:00:00Z',
};
const run = (o: Partial<PcRun> = {}): PcRun => ({ ...base, ...o });

describe('runRowFor', () => {
  it.each([
    ['gate', 'gate', 'commit'],
    ['gate-fast', 'gate', 'fast'],
    ['e2e-nightly', 'e2e', 'full'],
    ['e2e-short', 'e2e', 'short'],
  ] as const)('maps run kind %s to kind %s lane %s', (k, kind, lane) => {
    const row = runRowFor(run({ kind: k }), 'start');
    expect(row.kind).toBe(kind);
    expect(row.lane).toBe(lane);
  });

  it('start row carries identity fields and finishedAt as startedAt, but no end fields', () => {
    expect(runRowFor(run(), 'start')).toEqual({
      v: 1, runId: 'r1', event: 'start', kind: 'gate', lane: 'commit', machine: 'pc', sha: 'abc',
      startedAt: '2026-12-08T10:00:00Z', logRef: 'logs/r1.log',
    });
  });

  it('end row adds endedAt, verdict, code, failing and stage as reason', () => {
    expect(runRowFor(run(), 'end')).toEqual({
      v: 1, runId: 'r1', event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', sha: 'abc',
      startedAt: '2026-12-08T10:00:00Z', endedAt: '2026-12-08T10:00:00Z', verdict: 'red', code: 3,
      failing: ['a.ts:1'], reason: 'lint', logRef: 'logs/r1.log',
    });
  });

  it('end row truncates failing to 10 entries', () => {
    const failing = Array.from({ length: 15 }, (_, i) => `f${String(i)}.ts:1`);
    expect(runRowFor(run({ failing }), 'end').failing).toEqual(failing.slice(0, 10));
  });

  it('end row omits reason when stage is null, and logRef when logPath is null', () => {
    const row = runRowFor(run({ stage: null, logPath: null }), 'end');
    expect(row).not.toHaveProperty('reason');
    expect(row).not.toHaveProperty('logRef');
  });

  it('start and note rows never carry reason even with a stage', () => {
    expect(runRowFor(run(), 'start')).not.toHaveProperty('reason');
    const note = runRowFor(run(), 'note');
    for (const k of ['reason', 'endedAt', 'verdict', 'code', 'failing']) expect(note).not.toHaveProperty(k);
    expect(note.logRef).toBe('logs/r1.log');
  });

  it('empty extra adds no optional fields', () => {
    const row = runRowFor(run(), 'start');
    for (const k of ['rawId', 'note', 'redClass']) expect(row).not.toHaveProperty(k);
    expect(runRowFor(run(), 'start', {})).toEqual(row);
  });

  it('extra.startedAt overrides the finishedAt default, on end rows too', () => {
    expect(runRowFor(run(), 'start', { startedAt: 'S' }).startedAt).toBe('S');
    const end = runRowFor(run(), 'end', { startedAt: 'S' });
    expect(end.startedAt).toBe('S');
    expect(end.endedAt).toBe('2026-12-08T10:00:00Z');
  });

  it('extra rawId, redClass and note are added', () => {
    const note = { ack: 'x', taken: 'y' };
    const row = runRowFor(run(), 'end', { rawId: 'raw', redClass: 'flake', note });
    expect(row.rawId).toBe('raw');
    expect(row.redClass).toBe('flake');
    expect(row.note).toEqual(note);
  });

  it('empty-string rawId and redClass are treated as absent; noMirror is not copied', () => {
    const row = runRowFor(run(), 'start', { rawId: '', redClass: '', noMirror: true });
    for (const k of ['rawId', 'redClass', 'noMirror']) expect(row).not.toHaveProperty(k);
  });
});
