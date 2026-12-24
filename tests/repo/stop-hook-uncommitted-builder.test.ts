import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/**
 * Stop hook (stop-agent-pool.sh): a builder that has not committed yet (HEAD still in main) counts while a process of its own is alive
 * in the worktree (pool-live-count-uncommitted-builders-1224). `lsof` is a PATH stub, so no real process or lsof binary is needed.
 */
const SID = 'sess1';
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const hookRoot = buildHookRoot();
const work = mkdtempSync(join(scratch, 'tte-stop-uncommitted-'));
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (repo: string, ...a: string[]): void => {
  const r = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { env: cleanEnv(), timeout: 60_000 });
  if (r.status !== 0) throw new Error(String(r.stderr));
};

interface Case {
  repo: string; lock: string; tasks: string; bin: string; calls: string;
  /** A claimed worktree on its own branch; with `commit` its HEAD is no longer in main. */
  claim: (slug: string, opts?: { commit?: boolean; dir?: string }) => string;
  /** What the stub lsof prints: one `[pid, cmd, cwd]` per process; a pid of `$PPID` is the process that ran lsof. */
  procs: (list: readonly (readonly [number | '$PPID', string, string])[]) => void;
  run: () => { stderr: string; status: number | null; lsofCalls: number };
}

function setup(name: string): Case {
  const dir = join(work, name);
  const repo = join(dir, 'repo'), lock = join(dir, 'locks'), tasks = join(dir, 'out', 'proj', SID, 'tasks'), bin = join(dir, 'bin'), calls = join(dir, 'lsof-calls');
  for (const d of [repo, join(lock, 'claims'), tasks, bin]) mkdirSync(d, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
  const stub = (body: string): void => { writeFileSync(join(bin, 'lsof'), `#!/bin/sh\necho call >> '${calls}'\n${body}\n`); chmodSync(join(bin, 'lsof'), 0o755); };
  stub('exit 1');
  return {
    repo, lock, tasks, bin, calls,
    claim: (slug, opts = {}) => {
      const wt = join(repo, '.claude/worktrees', opts.dir ?? slug);
      if (!existsSync(wt)) {
        git(repo, 'worktree', 'add', '-q', '-b', slug, wt);
        if (opts.commit === true) git(wt, 'commit', '-q', '--allow-empty', '-m', 'work');
      }
      writeFileSync(join(lock, 'claims', `${slug}.json`), JSON.stringify({ slug, worktree: wt, since: Date.now() - 1000 }));
      return wt;
    },
    procs: (list) => { stub(list.map(([pid, cmd, cwd]) => `printf 'p%s\\nc${cmd}\\nn${cwd}\\n' "${String(pid)}"`).join('\n')); },
    run: () => {
      const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
        input: JSON.stringify({ session_id: SID, stop_hook_active: false }),
        encoding: 'utf8',
        timeout: 60_000,
        env: {
          ...cleanEnv(), PATH: `${bin}:${process.env['PATH'] ?? ''}`,
          TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: join(dir, 'out'), TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
          TTE_SLO_DIR: join(dir, 'no-slo'), TTE_LOCK_ROOT: lock, TTE_CPU_LOCK_ROOT: join(dir, 'cpu-slots'), TTE_POOL_FAKE_FREE_GB: '500',
          CLAUDE_PROJECT_DIR: repo, TTE_POOL_MAX_BLOCKS: '9', TTE_HANDOFF_DIR: join(dir, 'handoff'), TTE_POOL_HOOK_DEADLINE_S: '60', TTE_POOL_HOOK_TL_S: '30',
        },
      });
      return { stderr: r.stderr, status: r.status, lsofCalls: existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n').length : 0 };
    },
  };
}

describe('Stop hook counts a builder that has not committed yet', () => {
  it('counts a worktree with HEAD in main and a live process inside it', () => {
    const c = setup('live');
    const wt = c.claim('agent-a');
    mkdirSync(join(wt, 'tools'));
    c.procs([[999991, 'node', `${wt}/tools`]]);
    const r = c.run();
    expect(r.stderr).toContain('~1 of 5');
    expect(r.status).toBe(2);
  });
  it('does not count a worktree with HEAD in main and no live process, nor one when lsof fails', () => {
    const c = setup('idle');
    c.claim('agent-a');
    c.procs([[999991, 'node', c.repo]]);
    expect(c.run().stderr).toContain('~0 of 5');
    const failed = setup('failed');
    failed.claim('agent-a');
    expect(failed.run().stderr).toContain('~0 of 5');
  });
  it('asks lsof once for several such worktrees and counts each once, even with two claims on one', () => {
    const c = setup('many');
    const a = c.claim('agent-a'), b = c.claim('agent-b');
    c.claim('agent-a-second', { dir: 'agent-a' });
    c.claim('agent-idle');
    c.procs([[999991, 'node', a], [999992, 'node', a], [999993, 'vitest', b]]);
    const r = c.run();
    expect(r.stderr).toContain('~2 of 5');
    expect(r.lsofCalls).toBe(1);
  });
  it('counts an unmerged worktree as before, without calling lsof', () => {
    const c = setup('unmerged');
    c.claim('agent-a', { commit: true });
    const r = c.run();
    expect(r.stderr).toContain('~1 of 5');
    expect(r.lsofCalls).toBe(0);
  });
  it('does not double count a worktree a running output names, or one a registered background job already counted', () => {
    const named = setup('named');
    const a = named.claim('agent-a');
    writeFileSync(join(named.tasks, 'ax.output'), 'working in .claude/worktrees/agent-a\n');
    named.procs([[999991, 'node', a]]);
    expect(named.run().stderr).toContain('~1 of 5');
    const bg = setup('bg');
    const b = bg.claim('agent-b');
    mkdirSync(join(bg.lock, 'bgjobs'), { recursive: true });
    writeFileSync(join(bg.lock, 'bgjobs', 'j.json'), JSON.stringify({ worktree: b, pid: process.pid }));
    bg.procs([[999991, 'node', b]]);
    expect(bg.run().stderr).toContain('~1 of 5');
  });
  it('ignores its own processes, the lsof probe and a leftover esbuild service', () => {
    const c = setup('own');
    const a = c.claim('agent-a');
    c.procs([['$PPID', 'node', a], [999991, 'lsof', a], [999992, 'esbuild', a]]);
    expect(c.run().stderr).toContain('~0 of 5');
  });
  it('does not count a claim whose worktree was removed', () => {
    const c = setup('removed');
    const a = c.claim('agent-a');
    rmSync(a, { recursive: true, force: true });
    c.procs([[999991, 'node', a]]);
    expect(c.run().stderr).toContain('~0 of 5');
  });
});
