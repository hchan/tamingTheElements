import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { useHookScript } from './helpers/hook-root';
import { QUEUE_DEPTH_CAP } from '../../tools/ci/pool-queue-depth';

const dirs: string[] = [];
const hook = useHookScript();
const realHook = resolve(import.meta.dirname, '../../.claude/hooks/stop-agent-pool.sh');

function run(root: string, input: string, env: Record<string, string> = { TTE_AGENT_POOL: '1' }): number {
  const r = spawnSync('bash', [hook()], {
    input,
    env: { ...process.env, TTE_AGENT_POOL: '', CLAUDE_PROJECT_DIR: root, TTE_AGENT_OUTPUT_ROOT: root, TTE_POOL_LOAD: '0', TTE_POOL_LOAD1: '', TTE_POOL_BATTERY: '100', TTE_POOL_TARGET: '', TTE_POOL_HOOK_DEADLINE_S: '3600', TTE_POOL_FAKE_FREE_GB: '500', TTE_SLO_DIR: join(root, 'no-slo'), TTE_LOCK_ROOT: join(resolve('.scratch'), 'tte-no-claim-locks'), ...env },
    encoding: 'utf8',
  });
  return r.status ?? -1;
}

const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function runFull(root: string, input: string, env: Record<string, string> = {}): { status: number; stderr: string } {
  const r = spawnSync('bash', [hook()], {
    input,
    env: { ...cleanEnv(), TTE_AGENT_POOL: '1', CLAUDE_PROJECT_DIR: root, TTE_AGENT_OUTPUT_ROOT: root, TTE_POOL_LOAD: '0', TTE_POOL_LOAD1: '', TTE_POOL_BATTERY: '100', TTE_POOL_TARGET: '7', TTE_POOL_HOOK_DEADLINE_S: '3600', TTE_POOL_FAKE_FREE_GB: '500', TTE_SLO_DIR: join(root, 'no-slo'), TTE_LOCK_ROOT: join(resolve('.scratch'), 'tte-no-claim-locks'), TTE_CPU_LOCK_ROOT: join(resolve('.scratch'), 'tte-no-cpu-locks'), ...env },
    encoding: 'utf8',
  });
  return { status: r.status ?? -1, stderr: r.stderr };
}

function makeRoot(files: Array<{ session: string; name: string; ageSec: number }>): string {
  const root = mkdtempSync(join(resolve('.scratch'), 'tte-pool-'));
  dirs.push(root);
  for (const f of files) {
    const d = join(root, 'proj', f.session, 'tasks');
    mkdirSync(d, { recursive: true });
    const p = join(d, f.name);
    writeFileSync(p, 'x');
    const t = new Date(Date.now() - f.ageSec * 1000);
    utimesSync(p, t, t);
  }
  return root;
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const fresh = (session: string, name: string) => ({ session, name, ageSec: 5 });

describe('stop-agent-pool hook', () => {
  it('is opt-in: does nothing without TTE_AGENT_POOL=1 or the marker file', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    expect(run(root, '{"session_id":"s1"}', {})).toBe(0);
    expect(run(root, '{"session_id":"s1"}')).toBe(2);
    mkdirSync(join(root, '.claude'), { recursive: true });
    writeFileSync(join(root, '.claude/agent-pool.on'), '');
    expect(run(root, '{"session_id":"s1"}', {})).toBe(2);
  });
  it('finds the session under a later root candidate when the first does not exist (macOS TMPDIR differs from /private/tmp)', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const missing = join(root, 'no-such-root');
    const r = runFull(root, '{"session_id":"s1"}', { TTE_AGENT_OUTPUT_ROOT: '', TTE_AGENT_OUTPUT_ROOTS: `${missing}:${root}` });
    expect(r.status).toBe(2);
    expect(runFull(root, '{"session_id":"s1"}', { TTE_AGENT_OUTPUT_ROOT: '', TTE_AGENT_OUTPUT_ROOTS: missing }).status).toBe(0);
  });
  it('does not count planners, reviewers or other non-builder agents; unknown, missing or malformed meta counts', () => {
    const root = makeRoot([]);
    const tasks = join(root, 'proj', 's1', 'tasks');
    mkdirSync(tasks, { recursive: true });
    const add = (id: string, meta: string | null) => {
      const jsonl = join(root, `agent-${id}.jsonl`);
      writeFileSync(jsonl, 'x');
      if (meta !== null) writeFileSync(join(root, `agent-${id}.meta.json`), meta);
      symlinkSync(jsonl, join(tasks, `a${id}.output`));
    };
    const ty = (x: string) => JSON.stringify({ agentType: x });
    for (const [i, x] of ['small-planner', 'Plan', 'Explore', 'art-director', 'gameplay-balance-analyst', 'repo-score', 'parity-verifier', 'hero-artist', 'code-reviewer', 'docs-reviewer', 'test-reviewer', 'determinism-reviewer', 'netcode-reviewer', 'a11y-ux-reviewer', 'perf-budget-reviewer', 'asset-pipeline-reviewer'].entries()) add(`n${String(i)}`, ty(x));
    const count = (target: number) => runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: String(target) });
    const none = count(1);
    expect(none.status).toBe(2);
    expect(none.stderr).toContain('~0 of 1');
    add('b1', ty('wp-implementer'));
    add('b2', JSON.stringify({ agentType: 'general-purpose', spawnedWithWorktree: true }));
    add('b2b', JSON.stringify({ agentType: 'general-purpose', worktreePath: '/x/.claude/worktrees/y' }));
    add('b3', null);
    add('b4', '');
    add('b5', 'not json');
    add('b6', '{"other":1}');
    expect(count(7).status).toBe(0);
    const eight = count(8);
    expect(eight.status).toBe(2);
    expect(eight.stderr).toContain('~7 of 8');
  });
  it('a general-purpose agent without a worktree (planner, scout) is not a builder', () => {
    const root = makeRoot([]);
    const tasks = join(root, 'proj', 's1', 'tasks');
    mkdirSync(tasks, { recursive: true });
    const jsonl = join(root, 'agent-g.jsonl');
    writeFileSync(jsonl, 'x');
    writeFileSync(join(root, 'agent-g.meta.json'), JSON.stringify({ agentType: 'general-purpose', spawnedWithWorktree: false }));
    symlinkSync(jsonl, join(tasks, 'ag.output'));
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('~0 of 1');
  });
  it('a general-purpose agent whose first prompt line names a hand-made worktree counts as a builder', () => {
    const root = makeRoot([]);
    const tasks = join(root, 'proj', 's1', 'tasks');
    mkdirSync(tasks, { recursive: true });
    const add = (id: string, prompt: string) => {
      const jsonl = join(root, `agent-${id}.jsonl`);
      writeFileSync(jsonl, `${JSON.stringify({ type: 'user', message: { content: prompt } })}\nsecond line\n`);
      writeFileSync(join(root, `agent-${id}.meta.json`), JSON.stringify({ agentType: 'general-purpose' }));
      symlinkSync(jsonl, join(tasks, `a${id}.output`));
    };
    add('w1', 'Work in the worktree .claude/worktrees/foo and build it');
    const one = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' });
    expect(one.status).toBe(0);
    add('w2', 'Work in ~/claudetmp/wt-bar');
    expect(runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '2' }).status).toBe(0);
    add('w3', 'Just scout the repo');
    const three = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '3' });
    expect(three.status).toBe(2);
    expect(three.stderr).toContain('~2 of 3');
  });
  it('no ESCALATE at 0 builders while a planner or scout runs', () => {
    const root = makeRoot([]);
    const tasks = join(root, 'proj', 's1', 'tasks');
    mkdirSync(tasks, { recursive: true });
    const jsonl = join(root, 'agent-e.jsonl');
    writeFileSync(jsonl, 'x');
    writeFileSync(join(root, 'agent-e.meta.json'), JSON.stringify({ agentType: 'Explore' }));
    symlinkSync(jsonl, join(tasks, 'ae.output'));
    for (let i = 0; i < 4; i++) {
      const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' });
      expect(r.status).toBe(2);
      expect(r.stderr).not.toContain('ESCALATE');
    }
  });
  it('names how many planners and reviewers it excluded from the builder count', () => {
    const root = makeRoot([]);
    const tasks = join(root, 'proj', 's1', 'tasks');
    mkdirSync(tasks, { recursive: true });
    const add = (id: string, meta: object) => {
      const jsonl = join(root, `agent-${id}.jsonl`);
      writeFileSync(jsonl, 'x');
      writeFileSync(join(root, `agent-${id}.meta.json`), JSON.stringify(meta));
      symlinkSync(jsonl, join(tasks, `a${id}.output`));
    };
    const one = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' });
    expect(one.stderr).not.toContain('excluded');
    add('p1', { agentType: 'small-planner' });
    add('p2', { agentType: 'code-reviewer' });
    add('p3', { agentType: 'general-purpose', spawnedWithWorktree: false });
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' });
    expect(r.stderr).toContain('~0 of 1');
    expect(r.stderr).toContain('(3 planners excluded)');
  });
  it('a non-numeric TTE_POOL_MAX_BLOCKS falls back to 4', () => {
    const root = makeRoot([]);
    const active = '{"session_id":"s1","stop_hook_active":true}';
    for (let i = 0; i < 4; i++) expect(run(root, active, { TTE_AGENT_POOL: '1', TTE_POOL_MAX_BLOCKS: 'abc' })).toBe(2);
    expect(run(root, active, { TTE_AGENT_POOL: '1', TTE_POOL_MAX_BLOCKS: 'abc' })).toBe(0);
  });
  it('blocks when fewer than the target of this session agents are growing', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output'), fresh('other', 'agent-b.output'), fresh('other', 'agent-c.output')]);
    expect(run(root, '{"session_id":"s1"}')).toBe(2);
  });
  it('defaults the target to slots + 5 (7) and honours TTE_POOL_TARGET', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => fresh('s1', `agent-${x}.output`));
    const four = makeRoot(names.slice(0, 4));
    expect(run(four, '{"session_id":"s1"}')).toBe(2);
    expect(run(four, '{"session_id":"s1"}', { TTE_AGENT_POOL: '1', TTE_POOL_TARGET: '4' })).toBe(0);
    expect(run(makeRoot(names), '{"session_id":"s1"}')).toBe(0);
  });
  it('falls back to the default target when TTE_POOL_TARGET is not a number', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: 'abc' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('of 7');
  });
  describe('target file .claude/agent-pool.target', () => {
    const withFile = (text: string | null, env: Record<string, string> = {}): { status: number; stderr: string } => {
      const root = makeRoot([fresh('s1', 'agent-a.output')]);
      mkdirSync(join(root, '.claude'), { recursive: true });
      if (text !== null) writeFileSync(join(root, '.claude', 'agent-pool.target'), text);
      return runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '', ...env });
    };
    it('file sets the target', () => {
      expect(withFile('10\n').stderr).toContain('of 10');
    });
    it('env beats the file', () => {
      expect(withFile('10\n', { TTE_POOL_TARGET: '4' }).stderr).toContain('of 4');
    });
    it('bad or missing file falls back to slots + 5', () => {
      expect(withFile('abc\n').stderr).toContain('of 7');
      expect(withFile('0').stderr).toContain('of 7');
      expect(withFile(null).stderr).toContain('of 7');
    });
    it('clamps the file value to 20', () => {
      expect(withFile('99').stderr).toContain('of 20');
    });
  });
  it('never blocks when load1 >= 27 or battery < 10%', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    expect(run(root, '{"session_id":"s1"}', { TTE_AGENT_POOL: '1', TTE_POOL_LOAD: '27.5' })).toBe(0);
    expect(run(root, '{"session_id":"s1"}', { TTE_AGENT_POOL: '1', TTE_POOL_LOAD: '26.9' })).toBe(2);
    expect(run(root, '{"session_id":"s1"}', { TTE_AGENT_POOL: '1', TTE_POOL_BATTERY: '9' })).toBe(0);
    expect(run(root, '{"session_id":"s1"}', { TTE_AGENT_POOL: '1', TTE_POOL_BATTERY: '21' })).toBe(2);
  });
  it('TTE_POOL_LOAD1 skips the launch demand from load1 27 up (cap 28 minus one), demand unchanged below', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const input = '{"session_id":"s1"}';
    const high = runFull(root, input, { TTE_AGENT_POOL: '1', TTE_POOL_LOAD1: '30' });
    expect(high.status).toBe(0);
    expect(high.stderr).toBe('');
    expect(run(root, input, { TTE_AGENT_POOL: '1', TTE_POOL_LOAD1: '27' })).toBe(0);
    expect(run(root, input, { TTE_AGENT_POOL: '1', TTE_POOL_LOAD1: '5' })).toBe(2);
  });
  it('battery floor: at or below 20% (even on AC) it does not block, and says so once per low spell', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const input = '{"session_id":"s1"}';
    const low = runFull(root, input, { TTE_POOL_BATTERY: '20' });
    expect(low.status).toBe(0);
    expect(low.stderr).toContain('floor 20%');
    expect(runFull(root, input, { TTE_POOL_BATTERY: '10' })).toEqual({ status: 0, stderr: '' });
    expect(runFull(root, input, { TTE_POOL_BATTERY: '21' }).status).toBe(2);
    expect(runFull(root, input, { TTE_POOL_BATTERY: '20' }).stderr).toContain('floor 20%');
  });
  it('ignores stale outputs and non-agent task outputs', () => {
    const root = makeRoot([
      fresh('s1', 'agent-a.output'),
      { session: 's1', name: 'agent-old.output', ageSec: 7 * 3600 },
      fresh('s1', 'bash-1.output'),
    ]);
    expect(run(root, '{"session_id":"s1"}')).toBe(2);
  });
  it('counts a quiet but unfinished builder (10 min without output) and not a finished one', () => {
    const root = makeRoot([
      { session: 's1', name: 'agent-quiet.output', ageSec: 600 },
      { session: 's1', name: 'agent-done.output', ageSec: 60 },
    ]);
    writeFileSync(join(root, 'proj', 's1', 'tasks', 'agent-done.output'), '{"stop_reason":"end_turn"}\n');
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '2' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('~1 of 2');
    expect(runFull(root, '{"session_id":"s1"}', { TTE_POOL_TARGET: '1' }).status).toBe(0);
  });
  it('counts a finished builder with a held claim and a live background job as running', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const locks = join(root, 'locks');
    mkdirSync(join(locks, 'claims'), { recursive: true });
    mkdirSync(join(locks, 'bgjobs'), { recursive: true });
    const env = { TTE_AGENT_POOL: '1', TTE_POOL_TARGET: '2', TTE_LOCK_ROOT: locks };
    const input = '{"session_id":"s1"}';
    const claim = (since: number): void => {
      writeFileSync(join(locks, 'claims', 'x.json'), JSON.stringify({ key: 'x', slug: 'wt-x', worktree: '/wt/x', since }));
    };
    const job = (pid: number): void => {
      writeFileSync(join(locks, 'bgjobs', 'x.json'), JSON.stringify({ worktree: '/wt/x', pid }));
    };
    expect(run(root, input, env)).toBe(2);
    claim(Date.now());
    expect(run(root, input, env)).toBe(2); // claim alone is not enough
    job(process.pid);
    expect(run(root, input, env)).toBe(0);
    job(2147483646);
    expect(run(root, input, env)).toBe(2); // dead job
    job(process.pid);
    claim(Date.now() - 7 * 3600_000);
    expect(run(root, input, env)).toBe(2); // stale claim
  });
  it('counts a finished builder whose claim sits on an unmerged .claude/worktrees/<slug> worktree with no bgjob', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const locks = join(root, 'locks');
    mkdirSync(join(locks, 'claims'), { recursive: true });
    const repo = join(root, 'repo');
    const wt = join(repo, '.claude', 'worktrees', 'slug-x');
    const git = (cwd: string, ...a: string[]): void => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, env: cleanEnv(), encoding: 'utf8' });
      expect(r.status, r.stderr).toBe(0);
    };
    mkdirSync(repo, { recursive: true });
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
    git(repo, 'worktree', 'add', '-q', wt, '-b', 'slug-x');
    const env = { TTE_AGENT_POOL: '1', TTE_POOL_TARGET: '1', TTE_LOCK_ROOT: locks };
    const input = '{"session_id":"s1"}';
    const claim = (since: number): void => {
      writeFileSync(join(locks, 'claims', 'x.json'), JSON.stringify({ key: 'x', slug: 'slug-x', worktree: wt, since }));
    };
    const outFile = join(root, 'proj', 's1', 'tasks', 'agent-a.output');
    writeFileSync(outFile, '{"stop_reason":"end_turn"}\n');
    expect(run(root, input, env)).toBe(2); // no claim
    claim(Date.now());
    git(wt, 'commit', '-q', '--allow-empty', '-m', 'work');
    expect(run(root, input, env)).toBe(0); // unmerged branch with an open claim
    claim(Date.now() - 7 * 3600_000);
    expect(run(root, input, env)).toBe(2); // stale claim
    claim(Date.now());
    git(repo, 'merge', '-q', '--ff-only', 'slug-x');
    expect(run(root, input, env)).toBe(2); // merged into main
  });
  it('exits 0 silently when the cpu-slot queue is at the cap, still blocks below it', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const locks = join(root, 'locks');
    const waiter = (i: number): void => {
      const d = join(locks, `cpu-wait-${String(process.pid + i)}.lock`);
      mkdirSync(d, { recursive: true });
      writeFileSync(join(d, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: 1000 + i, cwd: '/w/x', cmd: 'gate' }));
    };
    const env = { TTE_POOL_TARGET: '3', TTE_CPU_LOCK_ROOT: locks };
    for (let i = 1; i < QUEUE_DEPTH_CAP; i++) waiter(i);
    expect(runFull(root, '{"session_id":"s1"}', env).status).toBe(2);
    waiter(QUEUE_DEPTH_CAP);
    expect(runFull(root, '{"session_id":"s1"}', env)).toEqual({ status: 0, stderr: '' });
  });
  it('exits 0 silently while launch pacing holds (pool-check --pacing exits 19), still blocks when it is free', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const locks = join(root, 'locks');
    mkdirSync(join(locks, 'claims'), { recursive: true });
    const env = { TTE_POOL_TARGET: '3', TTE_LOCK_ROOT: locks };
    const input = '{"session_id":"s1"}';
    expect(runFull(root, input, env).status).toBe(2);
    writeFileSync(join(locks, 'claims', 'slug_other.json'), JSON.stringify({ key: 'slug:other', slug: 'other', worktree: '/wt/o', since: Date.now() }));
    expect(runFull(root, input, env)).toEqual({ status: 0, stderr: '' });
    writeFileSync(join(locks, 'claims', 'slug_other.json'), JSON.stringify({ key: 'slug:other', slug: 'other', worktree: '/wt/o', since: Date.now() - 30 * 60_000 }));
    expect(runFull(root, input, env).status).toBe(2);
  });
  it('honours stop_hook_active, missing session_id and missing root', () => {
    const root = makeRoot([]);
    const active = '{"session_id":"s1","stop_hook_active":true}';
    for (let i = 0; i < 4; i++) expect(run(root, active)).toBe(2);
    expect(run(root, active)).toBe(0);
    expect(run(root, '{}')).toBe(0);
    expect(run(join(root, 'nope'), '{"session_id":"s1"}')).toBe(0);
  });
  it('no longer offers "say so and stop" as a way out', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const r = runFull(root, '{"session_id":"s1"}');
    expect(r.status).toBe(2);
    expect(r.stderr).not.toContain('say so and stop');
    expect(r.stderr).toContain('rule 8');
  });
  it('prints ESCALATE on the third idle turn in a row and resets when an agent appears', () => {
    const root = makeRoot([]);
    mkdirSync(join(root, 'proj', 's1', 'tasks'), { recursive: true });
    const input = '{"session_id":"s1"}';
    expect(runFull(root, input).stderr).not.toContain('ESCALATE');
    expect(runFull(root, input).stderr).not.toContain('ESCALATE');
    expect(runFull(root, input).stderr).toContain('ESCALATE');
    const p = join(root, 'proj', 's1', 'tasks', 'agent-a.output');
    writeFileSync(p, 'x');
    expect(runFull(root, input).stderr).not.toContain('ESCALATE');
    rmSync(p);
    expect(runFull(root, input).stderr).not.toContain('ESCALATE');
  });
  it('ESCALATE appends the stuck state to the newest handoff file', () => {
    const root = makeRoot([]);
    mkdirSync(join(root, 'proj', 's1', 'tasks'), { recursive: true });
    const hdir = join(root, 'handoff');
    mkdirSync(hdir);
    const old = join(hdir, 'a.md');
    const newest = join(hdir, 'b.md');
    writeFileSync(old, 'old\n');
    writeFileSync(newest, 'new\n');
    utimesSync(old, new Date(Date.now() - 5000), new Date(Date.now() - 5000));
    const input = '{"session_id":"s1"}';
    const env = { TTE_HANDOFF_DIR: hdir };
    runFull(root, input, env);
    runFull(root, input, env);
    expect(readFileSync(newest, 'utf8')).toBe('new\n');
    runFull(root, input, env);
    expect(readFileSync(newest, 'utf8')).toContain('STUCK (ESCALATE');
    expect(readFileSync(old, 'utf8')).toBe('old\n');
  });
  it('appends the NOT PUSHED line at 0 builders only', () => {
    const outRoot = makeRoot([fresh('s1', 'agent-a.output')]);
    mkdirSync(join(outRoot, 'proj', 's1', 'tasks'), { recursive: true });
    const repo = mkdtempSync(join(resolve('.scratch'), 'tte-pool-repo-'));
    dirs.push(repo);
    const g = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { env: cleanEnv() });
    g('init', '-q', '-b', 'main');
    g('commit', '-q', '--allow-empty', '-m', 'one');
    g('commit', '-q', '--allow-empty', '-m', 'two');
    g('update-ref', 'refs/remotes/origin/main', 'HEAD~1');
    mkdirSync(join(repo, '.git/logs/refs/remotes'), { recursive: true });
    writeFileSync(join(repo, '.git/logs/refs/remotes/origin/main'), `0 0 t <t@t> ${String(Math.floor(Date.parse('2026-11-27T02:05:00Z') / 1000))} +0000\tfetch: x\n`);
    const now = String(Date.parse('2026-11-28T09:00:00Z'));
    const extra = { CLAUDE_PROJECT_DIR: repo, TTE_NOW_MS: now, TZ: 'UTC' };
    expect(runFull(outRoot, '{"session_id":"s1"}', extra).stderr).toContain('Agent pool low');
    expect(runFull(outRoot, '{"session_id":"s1"}', extra).stderr).not.toContain('ahead of origin/main');
    rmSync(join(outRoot, 'proj', 's1', 'tasks', 'agent-a.output'));
    expect(runFull(outRoot, '{"session_id":"s1"}', extra).stderr).toContain('ahead of origin/main');
  });
  it('caps the ordered launches at pool:check --disk maxLaunch when disk is low', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const input = '{"session_id":"s1"}';
    const low = runFull(root, input, { TTE_POOL_FAKE_FREE_GB: '5' });
    expect(low.status).toBe(2);
    expect(low.stderr).toContain('Launch 1 builders');
    expect(low.stderr).toContain('launch at most 1');
    expect(low.stderr).toContain('5 GB free');
    const ok = runFull(root, input, { TTE_POOL_FAKE_FREE_GB: '500' });
    expect(ok.stderr).toContain('Launch 6 builders');
    expect(ok.stderr).not.toContain('launch at most');
  });
  it('does not block under the disk emergency floor and says so', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_FAKE_FREE_GB: '1' });
    expect(r.status).toBe(0);
    expect(r.stderr).toContain('disk emergency: free space first');
    expect(runFull(root, '{"session_id":"s1"}', { TTE_POOL_FAKE_FREE_GB: '5' }).status).toBe(2);
  });
  it('skips the disk call when the hook deadline is exhausted (TTE_POOL_HOOK_DEADLINE_S=0)', () => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const r = runFull(root, '{"session_id":"s1"}', { TTE_POOL_FAKE_FREE_GB: '5', TTE_POOL_HOOK_DEADLINE_S: '0' });
    expect(r.stderr).not.toContain('GB free');
  });
  it('keeps the default hook deadline at 7 s', () => {
    expect(readFileSync(realHook, 'utf8')).toContain('${TTE_POOL_HOOK_DEADLINE_S:-7}');
  });
});

describe('stop-agent-pool hook: SLO gate (T5)', () => {
  const finding = (missed: number, level: string, acked: boolean): string =>
    JSON.stringify({ at: new Date().toISOString(), findings: [{ stage: 'push', missed: 0, level: 'ok', cause: 'fine', next: 'n', acked: false }, { stage: 'gate', missed, level, cause: 'gate late', next: 'pnpm gate:commit', acked }] }, null, 2);
  const setup = (body: string, ageSec = 5): { root: string; env: Record<string, string> } => {
    const root = makeRoot([fresh('s1', 'agent-a.output')]);
    const slo = join(root, 'slo');
    mkdirSync(slo, { recursive: true });
    const p = join(slo, 'slo-status.json');
    writeFileSync(p, body);
    const t = new Date(Date.now() - ageSec * 1000);
    utimesSync(p, t, t);
    return { root, env: { TTE_SLO_DIR: slo, TTE_HANDOFF_DIR: join(root, 'handoff'), TTE_POOL_LOAD1: '30', TTE_POOL_TARGET: '1' } };
  };
  const stop = '{"session_id":"s1"}';

  it('unacked breach blocks at load 30; the message carries cause, next and the ack syntax', () => {
    const { root, env } = setup(finding(2, 'breach', false));
    const r = runFull(root, stop, env);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('gate late');
    expect(r.stderr).toContain('pnpm gate:commit');
    expect(r.stderr).toContain('pnpm slo:check --ack gate');
  });
  it('ack at missed=2 allows the stop; a status with missed 3 unacked blocks again', () => {
    const a = setup(finding(2, 'breach', true));
    expect(runFull(a.root, stop, a.env).status).toBe(0);
    const b = setup(finding(3, 'escalate', false));
    expect(runFull(b.root, stop, b.env).status).toBe(2);
  });
  it('a fresh ok file adds no block, a stale file (over 15 min) blocks, a missing file does not', () => {
    const ok = JSON.stringify({ at: 'x', findings: [{ stage: 'gate', missed: 0, level: 'ok', cause: 'c', next: 'n', acked: false }] }, null, 2);
    const a = setup(ok);
    expect(runFull(a.root, stop, a.env).status).toBe(0);
    const b = setup(ok, 16 * 60);
    const r = runFull(b.root, stop, b.env);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('older than 15 min');
    const c = setup(ok);
    rmSync(join(c.root, 'slo/slo-status.json'));
    expect(runFull(c.root, stop, c.env).status).toBe(0);
  });
  it('an escalate finding appends one line to the handoff file, once', () => {
    const { root, env } = setup(finding(3, 'escalate', false));
    mkdirSync(join(root, 'handoff'), { recursive: true });
    writeFileSync(join(root, 'handoff/h.md'), '# h\n');
    runFull(root, stop, env);
    runFull(root, stop, env);
    const text = readFileSync(join(root, 'handoff/h.md'), 'utf8');
    expect(text.match(/SLO ESCALATE gate:3/g)?.length).toBe(1);
  });
  it('stays under the 10 s hook timeout and still blocks when every tsx call hangs', () => {
    const proj = mkdtempSync(join(resolve('.scratch'), 'tte-pool-hang-'));
    dirs.push(proj);
    mkdirSync(join(proj, '.claude/hooks'), { recursive: true });
    mkdirSync(join(proj, 'node_modules/.bin'), { recursive: true });
    copyFileSync(realHook, join(proj, '.claude/hooks/stop-agent-pool.sh'));
    writeFileSync(join(proj, 'node_modules/.bin/tsx'), '#!/bin/sh\nexec sleep 30\n', { mode: 0o755 });
    const d = join(proj, 'out', 'proj', 's1', 'tasks');
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'agent-a.output'), 'x');
    const t0 = Date.now();
    const r = spawnSync('bash', [join(proj, '.claude/hooks/stop-agent-pool.sh')], {
      input: '{"session_id":"s1"}',
      env: { ...cleanEnv(), TTE_AGENT_POOL: '1', CLAUDE_PROJECT_DIR: proj, TTE_AGENT_OUTPUT_ROOT: join(proj, 'out'), TTE_POOL_LOAD: '0', TTE_POOL_LOAD1: '', TTE_POOL_BATTERY: '100', TTE_POOL_TARGET: '', TTE_SLO_DIR: join(proj, 'no-slo'), TTE_LOCK_ROOT: join(proj, 'no-locks') },
      encoding: 'utf8',
      timeout: 25000,
    });
    expect(Date.now() - t0).toBeLessThan(9000);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Agent pool low');
  }, 30000);
});
