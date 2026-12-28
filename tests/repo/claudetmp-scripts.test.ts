import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mqDir } from '../../tools/ci/mq-dir';

/** One successful mq-add.sh run takes 10-15 s on a calm Mac; under load it passed 60 s, was killed, and the red undid a good merge. */
const MQ_ADD_LIMIT_MS = 180_000;
/** Runs mq-add.sh in `repo`; a run killed at the limit says so instead of showing up as "expected null to be 0". */
const mqAdd = (repo: string, args: readonly string[]) => {
  const r = spawnSync('sh', [resolve('tools/ci/mq-add.sh'), ...args], { cwd: repo, env: { ...process.env, TTE_MQ_DIR: repo, MQ_QUEUE_FILE: '' }, encoding: 'utf8', timeout: MQ_ADD_LIMIT_MS });
  if (r.error) throw new Error(`mq-add.sh ${args.join(' ')} did not finish within ${String(MQ_ADD_LIMIT_MS / 1000)} s: ${r.error.message}`);
  return r;
};

const scripts = ['mq-add.sh', 'mq-drop.sh','mq-runner.sh', 'guard-merge-wait.sh'];

describe('process scripts live in tools/ci, not ~/claudetmp', () => {
  for (const s of scripts) {
    it(`${s} exists, parses with sh -n and has no absolute user path`, () => {
      const f = resolve('tools/ci', s);
      expect(existsSync(f)).toBe(true);
      expect(spawnSync('sh', ['-n', f], { timeout: 60_000 }).status).toBe(0);
      expect(readFileSync(f, 'utf8')).not.toMatch(/\/Users\/|\/home\/\w/);
    });
  }

  it('mqDir honours TTE_MQ_DIR and defaults to ~/claudetmp', () => {
    expect(mqDir({ TTE_MQ_DIR: '/x/y' })).toBe('/x/y');
    expect(mqDir({}).endsWith('claudetmp')).toBe(true);
  });

  it('mq-add.sh refuses a branch 0 commits ahead of main and queues one that is ahead', () => {
    mkdirSync('.scratch', { recursive: true });
    const repo = mkdtempSync(join(resolve('.scratch'), 'claudetmp-mq-'));
    const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, stdio: 'pipe', timeout: 60_000 });
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('config', 'commit.gpgsign', 'false');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    git('branch', 'empty');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-1)');
    const run = (b: string) => mqAdd(repo, [b]);
    const refused = run('empty');
    expect(refused.status).toBe(69);
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    expect(run('feat').status).toBe(0);
    expect(readFileSync(join(repo, 'mq.queue'), 'utf8')).toBe('feat\tMerge Add it (wp-1)\n');
  });

  it('mq-add.sh prints one confirmation line with the queue position on success and none on refusal', () => {
    mkdirSync('.scratch', { recursive: true });
    const repo = mkdtempSync(join(resolve('.scratch'), 'mq-confirm-'));
    const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, stdio: 'pipe', timeout: 60_000 });
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('config', 'commit.gpgsign', 'false');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    git('branch', 'empty');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-1)');
    writeFileSync(join(repo, 'mq.queue'), 'older\tMerge older\n');
    const run = (...a: string[]) => mqAdd(repo, a);
    const ok = run('feat', 'Merge Add it (wp-1)', '--fix');
    expect(ok.status).toBe(0);
    // the freeze note (tools/ci/mq-freeze-note.ts) appears only under a PC gate freeze; this test must not depend on the clock
    // the ran-on line (tools/ci/mq-add-ran-on.ts) is checked separately: at most one (none when no e2e was owed), after the queued line
    expect(ok.stdout.split('\n').filter((l) => /^mq-add: (latest e2e ran on:|no ran-on line found)/.test(l)).length).toBeLessThanOrEqual(1);
    expect(ok.stdout.split('\n').filter((l) => !l.startsWith('mq-add: merges frozen') && !/^mq-add: (latest e2e ran on:|no ran-on line found)/.test(l)).join('\n')).toBe("mq-add: queued feat (row 2 of 2, oldest 0m, subject: Merge Add it (wp-1))\nmq-add: result: grep 'mq: feat ' ~/claudetmp/mq-runner.log\n");
    const bad = run('empty');
    expect(bad.status).toBe(69);
    expect(bad.stdout).toBe('');
    expect(bad.stderr).toContain('mq-add:');
  });

  describe('mq-add.sh --status and --wait', () => {
    const dir = (): string => {
      mkdirSync('.scratch', { recursive: true });
      const d = mkdtempSync(join(resolve('.scratch'), 'mq-status-'));
      writeFileSync(join(d, 'mq.queue'), 'queued-b\tMerge q\n');
      writeFileSync(join(d, 'mq-runner.log'), 'mq: ok-b rc=0 \nmq: bad-b rc=4 \nmq: bad-b rc=7 \nmq: skip empty-b (0 ahead or missing)\n');
      return d;
    };
    // `--wait` runs tools/ci/wait-until.sh, which refuses inside agent- worktrees unless opted in: set it for this child only.
    const mq = (d: string, ...a: string[]) =>
      spawnSync('sh', [resolve('tools/ci/mq-add.sh'), ...a], {
        env: { ...process.env, TTE_MQ_DIR: d, MQ_QUEUE_FILE: '', ...(a[0] === '--wait' ? { TTE_WAIT_UNTIL_OK: '1' } : {}) },
        encoding: 'utf8',
        timeout: 60_000,
      });
    it('--status prints unknown, queued, rc=0, the latest rc!=0 and the skip rc', () => {
      const d = dir();
      expect(mq(d, '--status', 'nope').stdout.trim()).toBe('unknown');
      expect(mq(d, '--status', 'queued-b').stdout.trim()).toBe('queued');
      expect(mq(d, '--status', 'ok-b').stdout.trim()).toBe('rc=0');
      expect(mq(d, '--status', 'bad-b').stdout.trim()).toBe('rc=7');
      expect(mq(d, '--status', 'empty-b').stdout.trim()).toBe('rc=3');
      expect(mq(d, '--status').status).toBe(64);
    });
    it('--wait returns the result exit for a finished branch and 124 on timeout', () => {
      const d = dir();
      expect(mq(d, '--wait', 'ok-b', '--timeout', '5').status).toBe(0);
      expect(mq(d, '--wait', 'bad-b', '--timeout', '5').status).toBe(1);
      expect(mq(d, '--wait', 'queued-b', '--timeout', '1').status).toBe(124);
    });
  });

  it('guard-merge-wait.sh denies a self-matching pgrep loop and allows other commands', () => {
    if (spawnSync('jq', ['--version'], { timeout: 60_000 }).status !== 0) return;
    const run = (command: string) =>
      spawnSync('sh', [resolve('tools/ci/guard-merge-wait.sh')], { input: JSON.stringify({ tool_input: { command } }), encoding: 'utf8', timeout: 60_000 }).stdout;
    expect(run('nohup sh -c "while pgrep -f merge:queue; do :; done"')).toContain('"permissionDecision":"deny"');
    expect(run('ls')).toBe('');
  });
});
