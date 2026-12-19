import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): its builder count agrees with the agent list, and the NOT PUSHED note prints once per distinct state. */
const SID = 'sess1';
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const hookRoot = buildHookRoot();
const work = mkdtempSync(join(scratch, 'tte-stop-count-'));
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (repo: string, ...a: string[]): void => {
  const r = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { env: cleanEnv(), timeout: 60_000 });
  if (r.status !== 0) throw new Error(String(r.stderr));
};

/** A project whose main is ahead of origin/main and whose last night failed: push-alarm prints NOT PUSHED. */
function project(name: string, blocker: string): string {
  const repo = join(work, name);
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'two');
  git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD~1');
  mkdirSync(join(repo, '.git/logs/refs/remotes'), { recursive: true });
  writeFileSync(join(repo, '.git/logs/refs/remotes/origin/main'), `0 0 t <t@t> ${String(Date.parse('2026-11-27T02:05:00Z') / 1000)} +0000\tfetch: x\n`);
  mkdirSync(join(repo, '.git/tte-gate'), { recursive: true });
  writeFileSync(join(repo, '.git/tte-gate/nightly-fix-status.json'), JSON.stringify({ pushed: false, finishedAt: '2026-11-28T02:13:00Z', blockers: [blocker] }));
  return repo;
}

/** tasks dir with: 2 builder outputs (plain files), 1 scout (general-purpose, no worktree), and optionally a duplicate link to builder one's agent. */
function tasks(name: string, opts: { builders: number; scout: boolean; dupe?: boolean }): string {
  const root = join(work, name);
  const d = join(root, 'proj', SID, 'tasks');
  mkdirSync(d, { recursive: true });
  const agent = (id: string, meta?: object): void => {
    writeFileSync(join(d, `${id}.jsonl`), '{"x":1}\n');
    if (meta) writeFileSync(join(d, `${id}.meta.json`), JSON.stringify(meta));
    symlinkSync(`${id}.jsonl`, join(d, `a${id}.output`));
  };
  for (let i = 0; i < opts.builders; i++) agent(`b${String(i)}`, { agentType: 'general-purpose', spawnedWithWorktree: true });
  if (opts.scout) agent('s0', { agentType: 'general-purpose' });
  if (opts.dupe) symlinkSync('b0.jsonl', join(d, 'adupe.output'));
  return root;
}

function run(root: string, repo: string, active: boolean) {
  const lock = join(work, 'locks');
  mkdirSync(lock, { recursive: true });
  return spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: SID, stop_hook_active: active }),
    encoding: 'utf8',
    timeout: 60_000,
    env: {
      ...cleanEnv(), TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: root, TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: lock, TTE_NOW_MS: String(Date.parse('2026-11-28T09:00:00Z')), TZ: 'UTC',
      TTE_CPU_LOCK_ROOT: join(work, 'cpu-slots'), TTE_POOL_FAKE_FREE_GB: '500', CLAUDE_PROJECT_DIR: repo, TTE_POOL_MAX_BLOCKS: '9', TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
}

describe('Stop hook count and notice dedupe', () => {
  it('counts 2 builders and excludes the scout, matching the agent list', () => {
    const r = run(tasks('t1', { builders: 2, scout: true }), project('p1', 'b1'), false);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('~2 of 5');
    expect(r.stderr).toContain('(1 planners excluded)');
    expect(r.stderr).not.toContain('NOT PUSHED: main is');
  });
  it('counts one agent once even when two output links point at its transcript', () => {
    const r = run(tasks('t2', { builders: 2, scout: false, dupe: true }), project('p2', 'b1'), false);
    expect(r.stderr).toContain('~2 of 5');
  });
  it('prints the NOT PUSHED note once per state, again when the blocker changes', () => {
    const root = tasks('t3', { builders: 0, scout: false });
    const repo = project('p3', 'claude failed');
    const first = run(root, repo, false);
    expect(first.stderr).toContain('NOT PUSHED: main is');
    const second = run(root, repo, true);
    expect(second.status).toBe(2);
    expect(second.stderr).toContain('Agent pool low');
    expect(second.stderr).not.toContain('NOT PUSHED: main is');
    writeFileSync(join(repo, '.git/tte-gate/nightly-fix-status.json'), JSON.stringify({ pushed: false, finishedAt: '2026-11-28T02:13:00Z', blockers: ['a different blocker'] }));
    expect(run(root, repo, true).stderr).toContain('NOT PUSHED: main is');
  });
  it('ignores a real busy cpu-slot queue in the ambient env (hermetic: it silenced the hook once, rc=21 in a merge)', () => {
    const busy = join(work, 'busy-slots');
    for (let i = 0; i < 4; i++) {
      const lock = join(busy, `cpu-wait-${String(process.pid + i)}.lock`);
      mkdirSync(lock, { recursive: true });
      writeFileSync(join(lock, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: 1000 + i, cwd: '/w/x', cmd: 'gate' }));
    }
    const prev = process.env['TTE_CPU_LOCK_ROOT'];
    process.env['TTE_CPU_LOCK_ROOT'] = busy;
    try {
      expect(run(tasks('t4', { builders: 0, scout: false }), project('p4', 'claude failed'), false).stderr).toContain('NOT PUSHED: main is');
    } finally {
      if (prev === undefined) delete process.env['TTE_CPU_LOCK_ROOT']; else process.env['TTE_CPU_LOCK_ROOT'] = prev;
    }
  });
});
