import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendRow, readRows } from '../../tools/ci/builder-gate-ledger';
import { gateDir, main, type CollectMainDeps } from '../../tools/ci/builder-gate-collect';

type MakeQueue = NonNullable<CollectMainDeps['makeQueue']>;
interface Job { state: 'queued' | 'running' | 'final' | 'missing'; raw?: string; rc?: number }

const scratch = (): string => {
  const root = resolve('.scratch');
  mkdirSync(root, { recursive: true });
  return mkdtempSync(join(root, 'bgc-'));
};

/** A scratch git repo, so `gateDir` resolves `<repo>/.git/tte-gate` with no network or PC. The limit is 2 min: on a busy PC `git init` once took over 30 s. */
function gitRepo(): { repo: string; dir: string } {
  const repo = scratch();
  expect(spawnSync('git', ['init', '-q'], { cwd: repo, timeout: 120_000 }).status).toBe(0);
  return { repo, dir: gateDir(repo) };
}

/** Fake PC queues keyed by the owner namespace (`TTE_JOBS_OWNER`); records which owners were asked for. */
function fakeQueues(byOwner: Record<string, Record<string, Job>>): { makeQueue: MakeQueue; owners: Array<string | undefined> } {
  const owners: Array<string | undefined> = [];
  const makeQueue = ((env: Record<string, string | undefined>) => {
    const owner = env.TTE_JOBS_OWNER;
    owners.push(owner);
    const jobs = byOwner[owner ?? ''] ?? {};
    return {
      state: (id: string) => Promise.resolve(jobs[id]?.state ?? 'missing'),
      rawState: (id: string) => Promise.resolve(jobs[id]?.raw),
      poll: (id: string) => Promise.resolve(jobs[id]?.rc),
      fetch: () => Promise.resolve(),
    };
  }) as unknown as MakeQueue;
  return { makeQueue, owners };
}

function capture(): { lines: string[] } {
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((l: unknown) => { lines.push(String(l)); });
  return { lines };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('gateDir', () => {
  it('is <git-common-dir>/tte-gate and is shared by a linked worktree', () => {
    const { repo, dir } = gitRepo();
    expect(dir).toBe(join(realpathSync(repo), '.git', 'tte-gate'));
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x'], { cwd: repo, timeout: 30_000 });
    const wt = join(scratch(), 'wt');
    expect(spawnSync('git', ['worktree', 'add', '-q', '-b', 'other', wt], { cwd: repo, timeout: 30_000 }).status).toBe(0);
    expect(gateDir(wt)).toBe(dir);
  });
});

describe('builder-gate-collect main', () => {
  it('rejects arguments with exit 2 and prints usage', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await main(['--x'])).toBe(2);
    expect(err).toHaveBeenCalledWith(expect.stringContaining('usage'));
  });

  it('with no ledger exits 0, prints nothing and never builds a queue', async () => {
    const { repo } = gitRepo();
    const { lines } = capture();
    const makeQueue = vi.fn();
    expect(await main([], { repo, makeQueue: makeQueue as unknown as MakeQueue })).toBe(0);
    expect(lines).toEqual([]);
    expect(makeQueue).not.toHaveBeenCalled();
  });

  it('a final pass prints PASS, queues the branch via mq-add, marks the row collected and prints nothing more next time', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jp', branch: 'bp', sha: 'a', subject: 'Merge p (wp-p)', owner: 'agent-p' });
    const { lines } = capture();
    const mq: string[] = [];
    const { makeQueue, owners } = fakeQueues({ 'agent-p': { jp: { state: 'final', raw: 'done', rc: 0 } } });
    const mqAdd = (b: string, s: string): { ok: boolean; line: string } => { mq.push(`${b}|${s}`); return { ok: true, line: 'mq ok' }; };
    expect(await main([], { repo, makeQueue, mqAdd, head: () => 'a' })).toBe(0);
    expect(lines).toEqual(['PASS bp', 'mq ok']);
    expect(mq).toEqual(['bp|Merge p (wp-p)']);
    expect(owners).toContain('agent-p');
    expect(readRows(dir)[0]?.collected).toBe(true);
    await main([], { repo, makeQueue, mqAdd, head: () => 'a' });
    expect(lines).toHaveLength(2);
    expect(mq).toHaveLength(1);
  });

  it('a final failure prints FAIL with the exit-code hint when no log is fetched, skips mq-add and collects the row', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jf', branch: 'bf', sha: 'a', subject: 'Merge f (wp-f)', owner: 'o' });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: { jf: { state: 'final', raw: 'done', rc: 1 } } });
    const mqAdd = vi.fn(() => ({ ok: true, line: 'no' }));
    expect(await main([], { repo, makeQueue, mqAdd, head: () => 'a' })).toBe(0);
    expect(lines).toEqual(['FAIL bf (exit 1, job jf: see gpu:log)']);
    expect(mqAdd).not.toHaveBeenCalled();
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it('a job that only timed out waiting for the PC (95) prints BUSY, not FAIL, skips mq-add and collects the row', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jb', branch: 'bb', sha: 'a', subject: 'Merge b (wp-b)', owner: 'o' });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: { jb: { state: 'final', raw: 'failed', rc: 95 } } });
    const mqAdd = vi.fn(() => ({ ok: true, line: 'no' }));
    expect(await main([], { repo, makeQueue, mqAdd, head: () => 'a' })).toBe(0);
    expect(lines).toEqual(['BUSY bb jb: PC busy, nothing was tested; rerun check:builder']);
    expect(mqAdd).not.toHaveBeenCalled();
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it.each(['cancelled', 'lost'])('a %s job prints the upper-case state with branch and job and is collected', async (raw) => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jc', branch: 'bc', sha: 'a', owner: 'o' });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: { jc: { state: 'final', raw, rc: 1 } } });
    await main([], { repo, makeQueue });
    expect(lines).toEqual([`${raw.toUpperCase()} bc jc`]);
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it('a job unknown to the server for over 3 h prints MISSING once; a fresh one stays silent and uncollected', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'old', branch: 'bo', sha: 'a', owner: 'o', submittedAt: Date.now() - 4 * 3_600_000 });
    appendRow(dir, { jobId: 'new', branch: 'bn', sha: 'b', owner: 'o', submittedAt: Date.now() - 60_000 });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: {} });
    await main([], { repo, makeQueue });
    await main([], { repo, makeQueue });
    expect(lines).toEqual(['MISSING bo old (resubmit)']);
    const rows = readRows(dir);
    expect(rows.find((r) => r.jobId === 'old')?.collected).toBe(true);
    expect(rows.find((r) => r.jobId === 'new')?.collected).toBeFalsy();
  });

  it('a passed job whose branch head moved since the gate is not mq-added: one MOVED line, row collected', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jm', branch: 'bm', sha: 'abcdef1234', subject: 'Merge m (wp-m)', owner: 'o' });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: { jm: { state: 'final', raw: 'done', rc: 0 } } });
    const mqAdd = vi.fn(() => ({ ok: true, line: 'no' }));
    const head = (): string => '1234567890';
    await main([], { repo, makeQueue, mqAdd, head });
    await main([], { repo, makeQueue, mqAdd, head });
    expect(mqAdd).not.toHaveBeenCalled();
    expect(lines.filter((l) => l.startsWith('MOVED'))).toEqual(['MOVED bm gated abcdef1 head 1234567: rerun check:builder']);
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it('a passed job whose branch is gone prints GONE once and is not mq-added', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jg', branch: 'bgone', sha: 'abcdef1234', subject: 'Merge g (wp-g)', owner: 'o' });
    const { lines } = capture();
    const { makeQueue } = fakeQueues({ o: { jg: { state: 'final', raw: 'done', rc: 0 } } });
    const mqAdd = vi.fn(() => ({ ok: true, line: 'no' }));
    await main([], { repo, makeQueue, mqAdd, head: () => undefined });
    await main([], { repo, makeQueue, mqAdd, head: () => undefined });
    expect(mqAdd).not.toHaveBeenCalled();
    expect(lines.filter((l) => l.startsWith('GONE'))).toEqual(['GONE bgone']);
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it('a running job prints nothing and stays uncollected', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jr', branch: 'br', sha: 'a', owner: 'o' });
    const { lines } = capture();
    await main([], { repo, makeQueue: fakeQueues({ o: { jr: { state: 'running' } } }).makeQueue });
    expect(lines).toEqual([]);
    expect(readRows(dir)[0]?.collected).toBeFalsy();
  });

  it('an old row without an owner is looked up under an owner derived from its worktree-<name> branch', async () => {
    const { repo, dir } = gitRepo();
    appendRow(dir, { jobId: 'jw', branch: 'worktree-agent-zz', sha: 'a' });
    capture();
    const { makeQueue, owners } = fakeQueues({});
    await main([], { repo, makeQueue });
    // First call is the default queue (no owner); a later per-row queue carries a derived, non-empty owner.
    expect(owners[0]).toBeUndefined();
    expect(owners.slice(1).some((o) => typeof o === 'string' && o.length > 0)).toBe(true);
  });
});
