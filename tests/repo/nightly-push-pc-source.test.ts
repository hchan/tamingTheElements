/** T8 D1: the PC-blocker read is the union of pc-runs.jsonl (legacy) and runs.jsonl (ledger); Mac rows never block or clear. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describePush, pcBlockersBothViews, type PushStatus } from '../../tools/ci/nightly-push';
import { pcGateRedBlockers } from '../../tools/ci/nightly-pc-gate';
import { LEDGER_FILE } from '../../tools/ci/pc-run-ledger';
import { appendRun, type RunRow } from '../../tools/ci/run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

const AT = '2026-12-01T01:00:00.000Z';
const anc = (a: string, b: string): boolean => (a === 'r' && (b === 't' || b === 'g')) || (a === 't' && b === 'g');
const env = (legacy = false): Record<string, string | undefined> => (legacy ? { TTE_PUSH_READ_LEGACY: '1' } : {});

describe('push PC blockers, both views', () => {
  let dir: string;
  beforeEach(() => { mkdirSync(resolve('.scratch'), { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'push-pc-src-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  const gate = (runId: string, sha: string, verdict: string, over: Partial<RunRow> = {}): RunRow => ({
    v: 1, runId, event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', sha, startedAt: AT, endedAt: AT, verdict, code: verdict === 'ok' ? 0 : 1, ...over,
  });
  const ledger = (...rows: RunRow[]): void => { for (const r of rows) appendRun(dir, r, 'darwin'); };
  const legacyRow = (sha: string, verdict: PcRun['verdict']): PcRun => ({
    runId: `old-${sha}`, kind: 'gate', sha, lastGreenSha: null, suspect: { from: null, to: sha, count: 1 }, machine: 'pc', verdict, code: 1,
    failing: [], logPath: null, stage: null, next: 'none', finishedAt: AT,
  });

  it('a PC red only in runs.jsonl blocks and is logged as ledger-only', () => {
    ledger(gate('j1', 'r', 'red'));
    const r = pcBlockersBothViews({ env: env(), statusDir: dir }, 't', anc);
    expect(r.blockers).toHaveLength(1);
    expect(r.blockers[0]).toContain('open PC gate red r');
    expect(r.readSource.diff.join('\n')).toContain('push source: blocker only in ledger');
  });

  it('TTE_PUSH_READ_LEGACY=1 restores the legacy-only result', () => {
    ledger(gate('j1', 'r', 'red'));
    const r = pcBlockersBothViews({ env: env(true), statusDir: dir }, 't', anc);
    expect(r.blockers).toEqual([]);
    expect(r.readSource).toEqual({ mode: 'legacy', diff: [] });
  });

  it('a legacy-only red still blocks; ledger unavailable falls back with the unavailable line', () => {
    writeFileSync(join(dir, LEDGER_FILE), `${JSON.stringify(legacyRow('r', 'red'))}\n`);
    const r = pcBlockersBothViews({ env: env(), statusDir: dir }, 't', anc);
    expect(r.blockers).toHaveLength(1);
    expect(r.readSource.fallback).toBe('runs.jsonl missing');
    expect(r.readSource.diff[0]).toContain('ledger unavailable');
  });

  it('a Mac-only red does not block', () => {
    ledger(gate('j1', 'r', 'red', { machine: 'mac' }));
    expect(pcBlockersBothViews({ env: env(), statusDir: dir }, 't', anc).blockers).toEqual([]);
  });

  it('a later Mac green does not clear a PC red; a later PC green does', () => {
    ledger(gate('j1', 'r', 'red'), gate('j2', 'g', 'ok', { machine: 'mac' }));
    expect(pcBlockersBothViews({ env: env(), statusDir: dir }, 'g', anc).blockers).toHaveLength(1);
    ledger(gate('j3', 'g', 'ok'));
    expect(pcBlockersBothViews({ env: env(), statusDir: dir }, 'g', anc).blockers).toEqual([]);
  });

  it('a per-row exempt redClass skips only that row', () => {
    const rows = [{ kind: 'gate', verdict: 'red', sha: 'a', runId: '1', redClass: 'flaky' }, { kind: 'gate', verdict: 'red', sha: 'b', runId: '2', redClass: 'real' }];
    const out = pcGateRedBlockers(rows, 't', (a, b) => b === 't' && a !== 'origin/main');
    expect(out).toHaveLength(1);
    expect(out[0]).toContain('red b');
  });

  it('describePush prints readSource', () => {
    const s = { schema: 1, verdict: 'green', sha: 'abcdef1234', pushed: false, blockers: ['x'], finishedAt: AT, readSource: { mode: 'compare', diff: ['push source: blocker only in ledger: y'] } } as PushStatus;
    const text = describePush(s).join('\n');
    expect(text).toContain('push source: mode compare');
    expect(text).toContain('push source: blocker only in ledger: y');
  });
});
