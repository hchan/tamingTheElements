import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { directTsxPath } from '../support/direct-tsx-testkit';

const script = resolve('tools/ci/mq-add.sh');
const fastPath = directTsxPath();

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
  return runOn(fastPath, repo, queue, ...args);
}

// TTE_MQ_DIR keeps the guard off this machine's queue history (it ran two git commands per recorded revert) and its files.
function runOn(path: string | undefined, repo: string, queue: string, ...args: string[]): string {
  execFileSync('sh', [script, ...args], { timeout: 120_000, cwd: repo, env: { ...process.env, PATH: path, TTE_MQ_DIR: repo, MQ_QUEUE_FILE: queue } });
  return readFileSync(queue, 'utf8');
}

describe('tools/ci/mq-add.sh', () => {
  it('keeps an explicit subject (through the real corepack launch)', () => {
    const { repo, queue } = setup();
    expect(runOn(process.env['PATH'], repo, queue, 'feat', 'Merge custom (x)')).toBe('feat\tMerge custom (x)\n');
  });

  it('derives the subject from the branch tip when omitted', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, 'feat')).toBe('feat\tMerge Add the thing (wp-1)\n');
  });

  it('--fix appends the third field the runner reads as a fix row', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, '--fix', 'feat', 'Merge custom (x)')).toBe('feat\tMerge custom (x)\t--fix\n');
  });

  it('--front lands at row 2 and the line count grows by exactly 1', () => {
    const { repo, queue } = setup();
    writeFileSync(queue, 'a\tMerge a (a)\nb\tMerge b (b)\nc\tMerge c (c)\n');
    expect(run(repo, queue, '--front', 'feat', 'Merge custom (x)')).toBe('a\tMerge a (a)\nfeat\tMerge custom (x)\nb\tMerge b (b)\nc\tMerge c (c)\n');
  });

  it('--front appends on an empty or one-row queue and keeps --fix', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, '--front', 'feat', 'Merge custom (x)')).toBe('feat\tMerge custom (x)\n');
    const two = setup();
    writeFileSync(two.queue, 'a\tMerge a (a)\n');
    expect(run(two.repo, two.queue, '--front', '--fix', 'feat', 'Merge custom (x)')).toBe('a\tMerge a (a)\nfeat\tMerge custom (x)\t--fix\n');
  });

  it('--fix is accepted after the branch and subject (trailing position)', () => {
    const { repo, queue } = setup();
    expect(run(repo, queue, 'feat', 'Merge custom (x)', '--fix')).toBe('feat\tMerge custom (x)\t--fix\n');
  });

  it('exits 2 and queues nothing on an unknown trailing argument', () => {
    const { repo, queue } = setup();
    for (const extra of ['--bogus', 'extra']) {
      let status = 0;
      try {
        run(repo, queue, 'feat', 'Merge custom (x)', extra);
      } catch (e) {
        status = (e as { status: number }).status;
      }
      expect(status, extra).toBe(2);
    }
    expect(existsSync(queue)).toBe(false);
  });
});
