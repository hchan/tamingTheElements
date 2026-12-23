import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): a general-purpose agent working in an EXISTING worktree counts as a builder (pool-hook-count-existing-worktree-1222). */
const SID = 'sess1';
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const hookRoot = buildHookRoot();
const work = mkdtempSync(join(scratch, 'tte-stop-existing-wt-'));
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function counted(name: string, meta: object, prompt: string): string {
  const root = join(work, name);
  const d = join(root, 'proj', SID, 'tasks');
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'x.jsonl'), `${JSON.stringify({ message: { role: 'user', content: prompt } })}\n`);
  writeFileSync(join(d, 'x.meta.json'), JSON.stringify(meta));
  symlinkSync('x.jsonl', join(d, 'ax.output'));
  const repo = join(work, `${name}-repo`);
  mkdirSync(repo, { recursive: true });
  const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: SID, stop_hook_active: false }),
    encoding: 'utf8',
    timeout: 60_000,
    env: {
      ...cleanEnv(), TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: root, TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: join(work, `${name}-locks`), TTE_NOW_MS: String(Date.parse('2026-11-28T09:00:00Z')), TZ: 'UTC',
      TTE_CPU_LOCK_ROOT: join(work, 'cpu-slots'), TTE_POOL_FAKE_FREE_GB: '500', CLAUDE_PROJECT_DIR: repo, TTE_POOL_MAX_BLOCKS: '9', TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
  return r.stderr;
}

describe('Stop hook counts existing-worktree builders', () => {
  it('(a) general-purpose with its own worktree is a builder', () => {
    expect(counted('a', { agentType: 'general-purpose', spawnedWithWorktree: true }, 'do it')).toContain('~1 of 5');
  });
  it('(b) general-purpose without a worktree but naming .claude/worktrees/x is a builder', () => {
    expect(counted('b', { agentType: 'general-purpose' }, 'Work ONLY in .claude/worktrees/x')).toContain('~1 of 5');
  });
  it('(b2) the words "existing worktree" also count', () => {
    expect(counted('b2', { agentType: 'general-purpose' }, 'Work in the existing worktree of the branch')).toContain('~1 of 5');
  });
  it('(c) general-purpose without a worktree or such text is not a builder', () => {
    expect(counted('c', { agentType: 'general-purpose' }, 'research the question')).toContain('~0 of 5');
  });
  it('(d) a small-planner naming a worktree is still a planner', () => {
    expect(counted('d', { agentType: 'small-planner' }, 'read .claude/worktrees/x')).toContain('~0 of 5');
  });
});
