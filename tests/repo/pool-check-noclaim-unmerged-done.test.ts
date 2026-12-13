import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const TSX = resolve('node_modules/.bin/tsx');
const SCRIPT = resolve('tools/ci/pool-check.ts');
const SCRATCH = resolve('.scratch/pool-check-noclaim-unmerged-done');
let repo: string;
beforeEach(() => { mkdirSync(SCRATCH, { recursive: true }); repo = mkdtempSync(join(SCRATCH, 'fx-')); });
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 });
const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
const idea = (slug: string): string => `---\nstatus: idea\n---\n# Idea ${slug}\nDo the ${slug} thing.\n`;

describe('pool:check without --claim', () => {
  it('exits 10 for a slug done on another unmerged branch, as --claim does', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/queued.md', idea('queued'));
    g('add', '-A');
    g('commit', '-qm', 'init');
    g('checkout', '-qb', 'builder-1');
    put('ideas/done/queued.md', idea('queued'));
    g('add', '-A');
    g('commit', '-qm', 'done (queued)');
    g('checkout', '-q', 'main');
    put('.claude/agent-pool.on', ''); // untracked opt-in flag, else pool:check is a no-op
    const r = spawnSync(TSX, [SCRIPT, 'queued', '--sim', 'no'], { cwd: repo, encoding: 'utf8', timeout: 120_000 });
    expect(r.stdout).toContain('done on unmerged branch builder-1');
    expect(r.status).toBe(10);
  });
});
