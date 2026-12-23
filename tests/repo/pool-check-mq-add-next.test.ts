import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mqAddNextLine, stranded } from '../../tools/ci/pool-check-mq-next';

describe('mqAddNextLine (pure)', () => {
  const idea = '---\nstatus: done\n---\n# Fix the thing\nbody\n';
  it('prints the mq-add call without a suffix when the branch is queued', () => {
    const q = 'worktree-agent-abc\tMerge Fix the thing (s1)\n';
    expect(mqAddNextLine('worktree-agent-abc', 's1', idea, q)).toBe('next: sh ~/claudetmp/mq-add.sh worktree-agent-abc "Merge Fix the thing (s1)"');
  });
  it('adds (not queued) when the branch is absent from the queue', () => {
    expect(mqAddNextLine('worktree-agent-abc', 's1', idea, 'other\tMerge x (y)\n')).toBe('next: sh ~/claudetmp/mq-add.sh worktree-agent-abc "Merge Fix the thing (s1)" (not queued)');
    expect(mqAddNextLine('worktree-agent-abc', 's1', idea, undefined)).toContain('(not queued)');
  });
  it('parses only the awaiting-merge reason', () => {
    expect(stranded('done on unmerged branch b-1 (awaiting merge)')).toBe('b-1');
    expect(stranded('built on unmerged branch b-1 (idea not moved)')).toBeUndefined();
  });
});

const TSX = resolve('node_modules/.bin/tsx');
const SCRIPT = resolve('tools/ci/pool-check.ts');
const SCRATCH = resolve('.scratch/pool-check-mq-add-next');
let repo: string;
beforeEach(() => { mkdirSync(SCRATCH, { recursive: true }); repo = mkdtempSync(join(SCRATCH, 'fx-')); });
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });
const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 });
const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };

describe('pool:check CLI on a stranded done branch', () => {
  it('prints the next: line on stderr, queued and not queued', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/queued.md', '---\nstatus: idea\n---\n# Queued thing\nx\n');
    g('add', '-A'); g('commit', '-qm', 'init');
    g('checkout', '-qb', 'builder-1');
    put('ideas/done/queued.md', '---\nstatus: done\n---\n# Queued thing\nx\n');
    g('add', '-A'); g('commit', '-qm', 'done (queued)');
    g('checkout', '-q', 'main');
    put('.claude/agent-pool.on', '');
    const qf = join(repo, 'fake.queue');
    const run = (): { status: number | null; stderr: string } => spawnSync(TSX, [SCRIPT, 'queued', '--sim', 'no'], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_MQ_QUEUE: qf } });
    const a = run();
    expect(a.status).toBe(10);
    expect(a.stderr).toContain('next: sh ~/claudetmp/mq-add.sh builder-1 "Merge Queued thing (queued)" (not queued)');
    writeFileSync(qf, 'builder-1\tMerge Queued thing (queued)\n');
    const b = run();
    expect(b.stderr).toContain('"Merge Queued thing (queued)"\n');
    expect(b.stderr).not.toContain('(not queued)');
  });
});
