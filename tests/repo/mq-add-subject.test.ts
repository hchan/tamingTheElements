import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = resolve('tools/ci/mq-add.sh');

function setup(): { repo: string; queue: string } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), 'mq-add-'));
  const git = (...a: string[]) => execFileSync('git', a, { timeout: 60_000, cwd: repo, stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  git('checkout', '-q', '-b', 'feat');
  git('commit', '-q', '--allow-empty', '-m', 'Add the thing (wp-1)');
  return { repo, queue: join(repo, 'mq.queue') };
}

function run(repo: string, queue: string, ...args: string[]): string {
  execFileSync('sh', [script, ...args], { timeout: 120_000, cwd: repo, env: { ...process.env, MQ_QUEUE_FILE: queue } });
  return readFileSync(queue, 'utf8');
}

describe('tools/ci/mq-add.sh', () => {
  it('keeps an explicit subject', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, 'feat', 'Merge custom (x)')).toBe('feat\tMerge custom (x)\n');
  });

  it('derives the subject from the branch tip when omitted', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, 'feat')).toBe('feat\tMerge Add the thing (wp-1)\n');
  });

  it('--fix appends the third field the runner reads as a fix row', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, '--fix', 'feat', 'Merge custom (x)')).toBe('feat\tMerge custom (x)\t--fix\n');
  });
});
