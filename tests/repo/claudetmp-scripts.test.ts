import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mqDir } from '../../tools/ci/mq-dir';

const scripts = ['mq-add.sh', 'mq-runner.sh', 'guard-merge-wait.sh'];

describe('process scripts live in tools/ci, not ~/claudetmp', () => {
  for (const s of scripts) {
    it(`${s} exists, parses with sh -n and has no absolute user path`, () => {
      const f = resolve('tools/ci', s);
      expect(existsSync(f)).toBe(true);
      expect(spawnSync('sh', ['-n', f]).status).toBe(0);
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
    const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, stdio: 'pipe' });
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('config', 'commit.gpgsign', 'false');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    git('branch', 'empty');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-1)');
    const env = { ...process.env, TTE_MQ_DIR: repo, MQ_QUEUE_FILE: '' };
    const run = (b: string) => spawnSync('sh', [resolve('tools/ci/mq-add.sh'), b], { cwd: repo, env, encoding: 'utf8' });
    const refused = run('empty');
    expect(refused.status).toBe(69);
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    expect(run('feat').status).toBe(0);
    expect(readFileSync(join(repo, 'mq.queue'), 'utf8')).toBe('feat\tMerge Add it (wp-1)\n');
  });

  it('guard-merge-wait.sh denies a self-matching pgrep loop and allows other commands', () => {
    if (spawnSync('jq', ['--version']).status !== 0) return;
    const run = (command: string) =>
      spawnSync('sh', [resolve('tools/ci/guard-merge-wait.sh')], { input: JSON.stringify({ tool_input: { command } }), encoding: 'utf8' }).stdout;
    expect(run('nohup sh -c "while pgrep -f merge:queue; do :; done"')).toContain('"permissionDecision":"deny"');
    expect(run('ls')).toBe('');
  });
});
