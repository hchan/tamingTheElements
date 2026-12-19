import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { collect, failedFromSummary, resolveReds, submitJob } from '../../tools/ci/pc-gate-collect';
import { SUMMARY_FETCH } from '../../tools/ci/pc-gate-real';
import { LEDGER_FILE, readLedger } from '../../tools/ci/pc-run-ledger';
import { statusFile, type StoredStatus } from '../../tools/ci/pc-gate-store';
import type { Deps, GateQueue } from '../../tools/ci/pc-gate';
import type { PcRun } from '../../tools/ci/pc-run';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-collect-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const NOW = new Date(2026, 11, 1, 12, 5);
const ok = <T>(v: T): Promise<T> => Promise.resolve(v);
const baseQueue = (over: Partial<GateQueue> = {}): GateQueue => ({
  ready: () => ok(true), submit: (id) => ok(`raw-${id}`), poll: () => ok(0), fetch: () => ok(undefined), cancel: () => ok(undefined), ...over,
});
const mk = (q: GateQueue, over: Partial<Deps> = {}): { d: Deps; out: string[] } => {
  const out: string[] = [];
  let n = 0;
  const d: Deps = { env: {}, repo: dir, dir, now: () => NOW, mainSha: () => 'main1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => `id${String(++n)}`, out: (s) => { out.push(s); }, ...over };
  return { d, out };
};
const pending = (over: Partial<StoredStatus> = {}): StoredStatus => ({ ...EMPTY_STATUS, sha: 'sha1', state: 'pending', pendingSince: NOW.getTime(), lastSubmitAt: NOW.getTime(), rawId: 'raw-j1', jobId: 'j1', failure: null, updatedAt: '', ...over });
const rows = (): PcRun[] => readLedger(join(dir, LEDGER_FILE));
/** A fetch fake that drops files into the destination, as the real fetch does. */
const fetchWith = (files: Record<string, string>) => (_id: string, dest: string): Promise<void> => {
  for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(dest, rel)), { recursive: true }); writeFileSync(join(dest, rel), text); }
  return ok(undefined);
};
const summary = (steps: { name: string; ok: boolean; failingFiles?: string[] }[]): string => JSON.stringify({ steps });
const redRow = (runId: string, sha: string, kind = 'gate', extra: Record<string, unknown> = {}): string => JSON.stringify({ v: 1, runId, kind, verdict: 'red', sha, machine: 'pc', ...extra });
const seed = (...lines: string[]): void => { writeFileSync(join(dir, LEDGER_FILE), `${lines.join('\n')}\n`); };
const resolvedBy = (id: string): string | undefined => rows().find((x) => x.runId === id)?.resolvedBy;
const fresh = (over: Partial<StoredStatus> = {}): StoredStatus => pending({ rawId: null, jobId: null, ...over });

describe('failedFromSummary', () => {
  it('prefers failingFiles, falls back to the step name, skips ok steps, dedupes', () => {
    const t = summary([{ name: 'lint', ok: false, failingFiles: ['a.ts', 'b.ts'] }, { name: 'typecheck', ok: false }, { name: 'test', ok: true }, { name: 'dup', ok: false, failingFiles: ['a.ts'] }]);
    expect(failedFromSummary(t)).toEqual(['a.ts', 'b.ts', 'typecheck']);
  });
  it('an empty failingFiles list falls back to the step name', () => {
    expect(failedFromSummary(summary([{ name: 'lint', ok: false, failingFiles: [] }]))).toEqual(['lint']);
  });
  it('unreadable or step-less JSON gives an empty list', () => {
    expect(failedFromSummary('{nope')).toEqual([]);
    expect(failedFromSummary('{}')).toEqual([]);
  });
});

describe('collect', () => {
  it('no rawId: not-run, the queue is never polled, one ledger row', async () => {
    let polled = 0;
    const { d } = mk(baseQueue({ poll: () => { polled++; return ok(0); } }));
    const r = await collect(d, fresh());
    expect(polled).toBe(0);
    expect(r).toMatchObject({ state: 'not-run', rawId: null, jobId: null, notRunStreak: 1 });
    expect(rows()).toHaveLength(1);
  });
  it('poll throws: status returned unchanged, no ledger row, message says pending', async () => {
    const { d, out } = mk(baseQueue({ poll: () => Promise.reject(new CtlError('PC unreachable', 94)) }));
    const s = pending();
    expect(await collect(d, s)).toBe(s);
    expect(out.join('')).toContain('job stays pending');
    expect(existsSync(join(dir, LEDGER_FILE))).toBe(false);
  });
  it('still running (poll undefined): status returned unchanged', async () => {
    const { d, out } = mk(baseQueue({ poll: () => ok(undefined) }));
    const s = pending();
    expect(await collect(d, s)).toBe(s);
    expect(out.join('')).toContain('still running');
  });
  it('rc 0: pass, clears rawId and failure, keeps jobId, resolves the earlier open red it covers', async () => {
    seed(redRow('old', 'oldsha'));
    const { d } = mk(baseQueue(), { isAncestor: (a, b) => a === 'oldsha' && b === 'sha1' });
    const r = await collect(d, pending({ failure: { sha: 'x' } as StoredStatus['failure'] }));
    expect(r).toMatchObject({ state: 'pass', rawId: null, jobId: 'j1', failure: null, lastGreenSha: 'sha1', failed: [] });
    expect(resolvedBy('old')).toBe('j1');
  });
  it('rc 1 with a fetched summary: red, failed from failingFiles, failure carries the sha, jobId kept', async () => {
    const q = baseQueue({ poll: () => ok(1), fetch: fetchWith({ [`fetch/${SUMMARY_FETCH}`]: summary([{ name: 'test', ok: false, failingFiles: ['tests/x.test.ts'] }]), 'output.log': 'FAIL tests/x.test.ts\n' }) });
    const { d } = mk(q);
    const r = await collect(d, pending());
    expect(r).toMatchObject({ state: 'red', failed: ['tests/x.test.ts'], rawId: null, jobId: 'j1', redClass: null });
    expect(r.failure).toMatchObject({ sha: 'sha1' });
  });
  it('rc 1 and nothing fetched: failed falls back to gate:commit', async () => {
    const { d } = mk(baseQueue({ poll: () => ok(1) }));
    expect(await collect(d, pending())).toMatchObject({ state: 'red', failed: ['gate:commit'] });
  });
  it('rc 94 (infrastructure): not-run, jobId and rawId dropped', async () => {
    const { d } = mk(baseQueue({ poll: () => ok(94) }));
    const r = await collect(d, pending());
    expect(r.state).toBe('not-run');
    expect(r.jobId).toBeNull();
    expect(r.rawId).toBeNull();
  });
  it('fetch throws: the verdict still lands and the ledger stage says fetch failed', async () => {
    const { d, out } = mk(baseQueue({ fetch: () => Promise.reject(new Error('scp broke')) }));
    const r = await collect(d, pending());
    expect(r.state).toBe('pass');
    expect(out.join('')).toContain('could not fetch results (scp broke)');
    expect(rows().some((x) => (x.stage ?? '').includes('fetch failed: scp broke'))).toBe(true);
  });
  it('a throwing isAncestor does not break a pass, and the red stays open', async () => {
    seed(redRow('old', 'oldsha'));
    const { d } = mk(baseQueue(), { isAncestor: () => { throw new Error('git gone'); } });
    expect((await collect(d, pending())).state).toBe('pass');
    expect(resolvedBy('old')).toBeUndefined();
  });
});

describe('resolveReds', () => {
  it('resolves exact-sha and ancestor reds of gate and gate-fast kinds only', () => {
    seed(redRow('exact', 'g'), redRow('anc', 'a'), redRow('fast', 'a', 'gate-fast'), redRow('other', 'z'), redRow('e2e', 'a', 'e2e'));
    const { d } = mk(baseQueue(), { isAncestor: (a, b) => a === 'a' && b === 'g' });
    resolveReds(d, 'green1', 'g');
    expect([resolvedBy('exact'), resolvedBy('anc'), resolvedBy('fast')]).toEqual(['green1', 'green1', 'green1']);
    expect([resolvedBy('other'), resolvedBy('e2e')]).toEqual([undefined, undefined]);
  });
  it('without isAncestor only an exact sha is covered; a null green sha covers nothing', () => {
    seed(redRow('exact', 'g'), redRow('anc', 'a'));
    const { d } = mk(baseQueue());
    resolveReds(d, 'green1', null);
    expect([resolvedBy('exact'), resolvedBy('anc')]).toEqual([undefined, undefined]);
    resolveReds(d, 'green1', 'g');
    expect([resolvedBy('exact'), resolvedBy('anc')]).toEqual(['green1', undefined]);
  });
  it('never resolves the green run itself or an already resolved red', () => {
    seed(redRow('green1', 'g'), redRow('done', 'g', 'gate', { resolvedBy: 'earlier' }));
    const { d } = mk(baseQueue());
    resolveReds(d, 'green1', 'g');
    expect(resolvedBy('green1')).toBeUndefined();
    expect(resolvedBy('done')).toBe('earlier');
  });
});

describe('submitJob', () => {
  it('queue not ready: not-run, nothing submitted, no attempt id recorded', async () => {
    let submits = 0;
    const { d } = mk(baseQueue({ ready: () => ok(false), submit: () => { submits++; return ok('x'); } }));
    const r = await submitJob(d, fresh(), 'sha2');
    expect(submits).toBe(0);
    expect(r).toMatchObject({ state: 'not-run', rawId: null, attemptId: null });
  });
  it('success: submits top priority, pending with rawId/jobId, writes the attempt, removes the job dir', async () => {
    const prio: string[] = [];
    const prepared: string[] = [];
    const q = baseQueue({ submit: (id, _dir, p) => { prio.push(String(p)); return ok(`raw-${id}`); }, queued: () => ok(false) });
    const { d } = mk(q, { prepare: (sha, id, jobDir) => { prepared.push(`${sha}:${id}`); writeFileSync(join(jobDir, 'job.sh'), 'x'); } });
    const r = await submitJob(d, fresh(), 'sha2');
    expect(prio).toEqual(['top']);
    expect(prepared).toEqual(['sha2:id1']);
    expect(r).toMatchObject({ state: 'pending', sha: 'sha2', rawId: 'raw-id1', jobId: 'id1', attemptId: null, sentPriority: 'top', queuePlace: 'running' });
    expect(JSON.parse(readFileSync(statusFile(dir), 'utf8'))).toMatchObject({ attemptId: 'id1', attemptSha: 'sha2' });
    expect(existsSync(join(dir, 'pc-gate', 'id1', 'job'))).toBe(false);
  });
  it('queued() true reports queuePlace queued; a throwing queued() reports null', async () => {
    const a = await submitJob(mk(baseQueue({ queued: () => ok(true) })).d, fresh(), 'sha2');
    expect(a.queuePlace).toBe('queued');
    const b = await submitJob(mk(baseQueue({ queued: () => Promise.reject(new Error('x')) })).d, fresh(), 'sha2');
    expect(b.queuePlace).toBeNull();
    expect(b.state).toBe('pending');
  });
  it('submit throws: not-run, the attempt id and sha are kept for adoption, job dir removed', async () => {
    const { d } = mk(baseQueue({ submit: () => Promise.reject(new CtlError('boom', 93)) }));
    const r = await submitJob(d, fresh(), 'sha2');
    expect(r).toMatchObject({ state: 'not-run', attemptId: 'id1', attemptSha: 'sha2', rawId: null });
    expect(existsSync(join(dir, 'pc-gate', 'id1', 'job'))).toBe(false);
  });
  it('an earlier attempt exists on the queue: adopted with its own sha, nothing new submitted', async () => {
    let submits = 0;
    const polled: string[] = [];
    const q = baseQueue({ submit: () => { submits++; return ok('x'); }, poll: (r) => { polled.push(r); return r === 'old1' ? ok(undefined) : Promise.reject(new CtlError('no such job', 1)); } });
    const { d, out } = mk(q);
    const r = await submitJob(d, fresh({ attemptId: 'old1', attemptSha: 'oldsha' }), 'sha2');
    expect(submits).toBe(0);
    expect(polled).toEqual(['raw-old1', 'old1']);
    expect(r).toMatchObject({ state: 'pending', sha: 'oldsha', rawId: 'old1', jobId: 'old1', attemptId: null, attemptSha: null });
    expect(out.join('')).toContain('adopted earlier attempt old1');
  });
  it('PC unreachable while checking the earlier attempt: status returned as is, no submit', async () => {
    let submits = 0;
    const q = baseQueue({ submit: () => { submits++; return ok('x'); }, poll: () => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)) });
    const { d } = mk(q);
    const s = fresh({ attemptId: 'old1', attemptSha: 'oldsha' });
    expect(await submitJob(d, s, 'sha2')).toBe(s);
    expect(submits).toBe(0);
  });
  it('an earlier attempt that no longer exists is dropped and a fresh job goes out for the new sha', async () => {
    const { d } = mk(baseQueue({ poll: () => Promise.reject(new CtlError('no such job', 1)) }));
    const r = await submitJob(d, fresh({ attemptId: 'old1', attemptSha: 'oldsha' }), 'sha2');
    expect(r).toMatchObject({ state: 'pending', sha: 'sha2', jobId: 'id1', attemptId: null });
  });
});

describe('collect rc=124 timeout', () => {
  it('requeues once and prints timeout, requeued instead of a verdict', async () => {
    const { d, out } = mk(baseQueue({ poll: () => ok(124) }));
    const r = await collect(d, pending());
    expect(out.join('')).toContain('timeout, requeued');
    expect(r.rawId).toMatch(/^raw-/);
    expect(r.timeoutRequeuedSha).toBe('sha1');
  });
  it('a second timeout of the same sha is not requeued again', async () => {
    const { d, out } = mk(baseQueue({ poll: () => ok(124) }));
    const r = await collect(d, pending({ timeoutRequeuedSha: 'sha1' }));
    expect(out.join('')).not.toContain('requeued');
    expect(r.rawId).toBeNull();
  });
});
