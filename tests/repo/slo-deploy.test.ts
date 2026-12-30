import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { deployFacts, main, STATUS_FILE, type Exec } from '../../tools/ci/slo-check';
import { applyAcks, evaluate, exitCodeFor, type DeployFacts, type DeployRun, type Finding, type SloTable } from '../../tools/ci/slo-logic';
import { gitInit } from './helpers/git-fixture';

/** The `deploy` stage: the Pages build of the commit on origin/main. All gh output is injected; no test reaches the network. */
const table = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as SloTable;
const NOW = Date.parse('2026-12-28T12:00:00Z');
const SHA = 'a'.repeat(40);
const ago = (min: number): number => NOW - min * 60_000;
const oneRun = (over: Partial<DeployRun> = {}): DeployRun => ({ id: 111, status: 'completed', conclusion: 'success', createdMs: ago(120), startedMs: ago(120), ...over });
const read = (runs: DeployRun[], pushedMin = 120): DeployFacts => ({ sha: SHA, runs, pushedMs: ago(pushedMin) });
const judge = (deploy: DeployFacts): Finding => {
  const f = evaluate({ nowMs: NOW, localOffsetMin: 0, mainLog: [], verdicts: [], deploy }, table).find((x) => x.stage === 'deploy');
  if (!f) throw new Error('no deploy stage');
  return f;
};

describe('slo deploy stage', () => {
  it('a passed deploy is ok', () => {
    expect(judge(read([oneRun()]))).toMatchObject({ level: 'ok', missed: 0 });
  });
  it.each(['failure', 'cancelled', 'timed_out', 'startup_failure', 'skipped', ''])('a deploy that finished %j is a breach naming the run', (conclusion) => {
    const f = judge(read([oneRun({ conclusion })]));
    expect(f).toMatchObject({ level: 'breach', missed: 2 });
    expect(f.cause).toContain('aaaaaaa');
    expect(f.next).toContain('gh run view 111 --log-failed');
    expect(f.next).toContain('gh run rerun 111 --failed');
    expect(f.next).not.toMatch(/https?:|@/);
    expect(exitCodeFor([f])).toBe(31);
  });
  it('a running deploy is ok with a running note', () => {
    const f = judge(read([oneRun({ status: 'in_progress', conclusion: '', startedMs: ago(20) })]));
    expect(f.level).toBe('ok');
    expect(f.cause).toContain('running');
  });
  it.each(['in_progress', 'queued', 'waiting'])('a deploy still %s past the limit is a breach', (status) => {
    const f = judge(read([oneRun({ status, conclusion: '', startedMs: ago(table.params.deployStuckMin + 1) })]));
    expect(f).toMatchObject({ level: 'breach' });
    expect(f.next).toContain('gh run view 111');
  });
  it('a rerun restarts the clock (the latest attempt start counts, not the first creation)', () => {
    expect(judge(read([oneRun({ status: 'in_progress', conclusion: '', createdMs: ago(600), startedMs: ago(5) })])).level).toBe('ok');
  });
  it('no run shortly after the push is ok (still waiting)', () => {
    const f = judge(read([], table.params.deployMissingMin - 1));
    expect(f.level).toBe('ok');
    expect(f.cause).toContain('waiting');
  });
  it('no run an hour after the push is a breach', () => {
    const f = judge(read([], table.params.deployMissingMin));
    expect(f).toMatchObject({ level: 'breach' });
    expect(f.cause).toContain('no deploy run');
    expect(exitCodeFor([f])).toBe(31);
  });
  it('the newest run decides: an old failure then a later success is ok, an old success then a later failure is not', () => {
    const later = { id: 222, createdMs: ago(30), startedMs: ago(30) };
    expect(judge(read([oneRun({ conclusion: 'failure' }), oneRun(later)])).level).toBe('ok');
    expect(judge(read([oneRun(), oneRun({ ...later, conclusion: 'failure' })])).level).toBe('breach');
  });
  it('an unreadable run list is a warn that says unknown, never ok', () => {
    const f = judge({ unknown: 'gh run list timed out' });
    expect(f).toMatchObject({ level: 'warn', missed: 1 });
    expect(f.cause).toContain('unknown');
    expect(f.cause).toContain('gh run list timed out');
    expect(exitCodeFor([f])).toBe(30);
  });
  it('no run and no readable push time is unknown', () => {
    const f = judge({ sha: SHA, runs: [], pushedMs: undefined });
    expect(f).toMatchObject({ level: 'warn' });
    expect(f.cause).toContain('unknown');
  });
  it('an ack holds for the acked commit only', () => {
    const f = judge(read([oneRun({ conclusion: 'failure' })]));
    const acks = { deploy: { missed: 2, note: 'rerun', at: '', origin: SHA } };
    expect(applyAcks([f], acks, SHA)[0]?.acked).toBe(true);
    expect(applyAcks([f], acks, 'b'.repeat(40))[0]?.acked).toBe(false);
  });
});

const scratch = resolve(import.meta.dirname, '../../.scratch');
mkdirSync(scratch, { recursive: true });
const root = mkdtempSync(join(scratch, 'slo-deploy-'));
afterAll(() => { rmSync(root, { recursive: true, force: true }); });
let n = 0;
const git = (cwd: string, ...args: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 60_000 }).trim();
/** A throwaway repo; with `pushed`, origin/main is set by update-ref so it has a reflog entry, like a push leaves. */
function fixture(pushed: boolean): { repo: string; sha: string } {
  const repo = join(root, String(n++));
  mkdirSync(repo);
  gitInit(repo, ['-b', 'main']);
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  const sha = git(repo, 'rev-parse', 'HEAD');
  if (pushed) git(repo, '-c', 'core.logAllRefUpdates=true', 'update-ref', '-m', 'update by push', 'refs/remotes/origin/main', sha);
  return { repo, sha };
}
const ghRow = (sha: string, over: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ databaseId: 7, headSha: sha, status: 'completed', conclusion: 'success', createdAt: '2026-12-28T06:00:00Z', startedAt: '2026-12-28T06:20:00Z', ...over });
const gh = (stdout: string, status: number | null = 0, error?: Error): Exec => () => ({ status, stdout, error });

describe('deployFacts (reader)', () => {
  it('reads runs of the origin/main commit and the push time; asks gh without GITHUB_TOKEN and with a short timeout', () => {
    const { repo, sha } = fixture(true);
    vi.stubEnv('GITHUB_TOKEN', 'stale');
    const exec = vi.fn<Exec>(gh(JSON.stringify([ghRow(sha), ghRow('b'.repeat(40), { databaseId: 8 })])));
    const d = deployFacts(repo, exec);
    vi.unstubAllEnvs();
    if ('unknown' in d) throw new Error(d.unknown);
    expect(d.sha).toBe(sha);
    expect(d.runs).toEqual([{ id: 7, status: 'completed', conclusion: 'success', createdMs: Date.parse('2026-12-28T06:00:00Z'), startedMs: Date.parse('2026-12-28T06:20:00Z') }]);
    expect(Math.abs((d.pushedMs ?? 0) - Date.now())).toBeLessThan(120_000);
    const [cmd, args, , env, timeoutMs] = exec.mock.calls[0] ?? [];
    expect(cmd).toBe('gh');
    expect(args).toEqual(expect.arrayContaining(['run', 'list', '--workflow', 'ci.yml', '--commit', sha]));
    expect(args?.join(' ')).not.toMatch(/rerun|dispatch|workflow run/);
    expect(env?.['GITHUB_TOKEN']).toBeUndefined();
    expect(timeoutMs).toBeLessThanOrEqual(30_000);
  });
  it('no reflog entry for origin/main: the push time is undefined', () => {
    const { repo, sha } = fixture(true);
    git(repo, 'reflog', 'expire', '--expire=all', 'refs/remotes/origin/main');
    const d = deployFacts(repo, gh('[]'));
    expect(d).toEqual({ sha, runs: [], pushedMs: undefined });
  });
  /** gh whose `--commit` listing is empty (seen once for a commit that had a passed run); `second` answers the unfiltered listing. */
  const emptyByCommit = (second: Exec) => vi.fn<Exec>((cmd, args, ...rest) => (args.includes('--commit') ? gh('[]') : second)(cmd, args, ...rest));
  it('an empty commit-filtered list is confirmed by an unfiltered listing filtered by headSha', () => {
    const { repo, sha } = fixture(true);
    const exec = emptyByCommit(gh(JSON.stringify([ghRow('b'.repeat(40), { databaseId: 8 }), ghRow(sha)])));
    const d = deployFacts(repo, exec);
    if ('unknown' in d) throw new Error(d.unknown);
    expect(d.runs.map((r) => r.id)).toEqual([7]);
    const [, args, , env, timeoutMs] = exec.mock.calls[1] ?? [];
    expect(args).toEqual(expect.arrayContaining(['run', 'list', '--workflow', 'ci.yml', '--branch', 'main']));
    expect(env?.['GITHUB_TOKEN']).toBeUndefined();
    expect(timeoutMs).toBeLessThanOrEqual(30_000);
  });
  it('no run in either listing is no run', () => {
    const { repo, sha } = fixture(true);
    const exec = emptyByCommit(gh(JSON.stringify([ghRow('b'.repeat(40))])));
    expect(deployFacts(repo, exec)).toMatchObject({ sha, runs: [] });
    expect(exec).toHaveBeenCalledTimes(2);
  });
  it.each([
    ['a non-zero gh exit', gh('', 1)],
    ['output that is not a list', gh('{}')],
  ])('an empty commit-filtered list and a confirmation with %s is unknown', (_name, second) => {
    expect(deployFacts(fixture(true).repo, emptyByCommit(second))).toHaveProperty('unknown');
  });
  it.each([
    ['a non-zero gh exit', gh('', 1)],
    ['a timeout', gh('', null, Object.assign(new Error('t'), { code: 'ETIMEDOUT' }))],
    ['gh missing', gh('', null, Object.assign(new Error('e'), { code: 'ENOENT' }))],
    ['output that is not JSON', gh('rate limited')],
    ['output that is not a list', gh('{}')],
    ['a malformed row', gh('[{"databaseId":1}]')],
  ])('%s is unknown', (_name, exec) => {
    expect(deployFacts(fixture(true).repo, exec)).toHaveProperty('unknown');
  });
  it('no origin/main is unknown and gh is not called', () => {
    const exec = vi.fn<Exec>(gh('[]'));
    expect(deployFacts(fixture(false).repo, exec)).toHaveProperty('unknown');
    expect(exec).not.toHaveBeenCalled();
  });
});

describe('slo-check main with the deploy stage', () => {
  it('writes the finding, exits 31 on a failed deploy and stores the acked commit', () => {
    const { repo, sha } = fixture(true);
    const gate = join(repo, '.git', 'tte-gate');
    mkdirSync(join(gate, 'rest'), { recursive: true });
    const now = new Date(2026, 11, 1, 12, 0);
    writeFileSync(join(gate, 'rest', 'nightly-status.json'), JSON.stringify({ state: 'pass', startedAt: new Date(2026, 10, 29, 10, 5).toISOString() }));
    writeFileSync(join(gate, 'nightly-history.jsonl'), '');
    writeFileSync(join(gate, 'detect-runs.json'), JSON.stringify({ runs: [new Date(now.getTime() - 60_000).toISOString()] }));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const failed = (): DeployFacts => ({ sha, runs: [oneRun({ conclusion: 'failure' })], pushedMs: now.getTime() });
    const run = (...argv: string[]): number => main(['--diagnose-exit', '0', ...argv], repo, now, 12 * 60, () => [], failed);
    expect(run()).toBe(31);
    const status = JSON.parse(readFileSync(join(gate, STATUS_FILE), 'utf8')) as { findings: Finding[] };
    expect(status.findings.find((f) => f.stage === 'deploy')?.level).toBe('breach');
    expect(run('--ack', 'deploy', 'rerunning')).toBe(0);
    expect(readFileSync(join(gate, 'slo-acks.json'), 'utf8')).toContain(sha);
    vi.restoreAllMocks();
  });
});
