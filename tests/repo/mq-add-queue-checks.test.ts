import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';
import { badDoneStatus, ideasVerdict, replaceSubject } from '../../tools/ci/mq-add-queue-checks';

const SCRIPT = resolve(__dirname, '../../tools/ci/mq-add-queue-checks.ts');
const TSX = resolve(__dirname, '../../node_modules/.bin/tsx');
const SCRATCH = resolve(__dirname, '../../.scratch');
const DONE = (s: string): string => `---\nstatus: ${s}\n---\n# x\n`;

/** Fixture repo: main with a README, branch `b` adding the given files. */
function setup(files: Record<string, string>): string {
  mkdirSync(SCRATCH, { recursive: true });
  const dir = mkdtempSync(join(SCRATCH, 'mqqc-'));
  gitInit(dir, ['-b', 'main']);
  const g = (...a: string[]): void => void execFileSync('git', a, { cwd: dir, stdio: 'ignore', timeout: 60_000 });
  writeFileSync(join(dir, 'README'), 'x');
  g('add', '.');
  g('commit', '-q', '-m', 'base');
  g('checkout', '-q', '-b', 'b');
  writeFileSync(join(dir, 'code.ts'), 'export {};');
  for (const [f, t] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), t);
  }
  g('add', '.');
  g('commit', '-q', '-m', 'work');
  return dir;
}
const ideas = (dir: string, subject: string): { status: number | null; err: string } => {
  const r = spawnSync(TSX, [SCRIPT, 'ideas', 'b', dir, subject], { encoding: 'utf8', timeout: 60_000 });
  return { status: r.status, err: r.stderr };
};

describe('mq-add queue-time idea checks (process)', () => {
  it('rc=19 when the (slug) idea is still in ideas/brainstorm/ on the branch', () => {
    const dir = setup({ 'ideas/brainstorm/my-wp-1.md': DONE('idea') });
    const r = ideas(dir, 'Merge thing (my-wp-1)');
    expect(r.status).toBe(19);
    expect(r.err).toContain('pnpm idea:move my-wp-1 done');
  });
  it('passes when the idea moved to done, or the slug names no brainstorm file', () => {
    expect(ideas(setup({ 'ideas/done/my-wp-1.md': DONE('done') }), 'Merge thing (my-wp-1)').status).toBe(0);
    expect(ideas(setup({}), 'Merge thing (other-wp)').status).toBe(0);
  });
  it('rc=7 when a branch-added ideas/done file has status in-progress', () => {
    const r = ideas(setup({ 'ideas/done/my-wp-1.md': DONE('in-progress') }), 'Merge thing (my-wp-1)');
    expect(r.status).toBe(7);
    expect(r.err).toContain('status: in-progress');
  });
  it('pure verdicts: bad done status, brainstorm leftover, evidence-only skip', () => {
    const read = (): string => DONE('in-progress');
    expect(badDoneStatus(['ideas/done/a.md', 'ideas/brainstorm/b.md'], read).map((x) => x.file)).toEqual(['ideas/done/a.md']);
    expect(ideasVerdict('Merge x (a)', ['code.ts'], [], () => true, read)?.rc).toBe(19);
    expect(ideasVerdict('Merge x (a)', ['ideas/done/z.md'], [], () => true, read)).toBeUndefined();
  });
});

describe('mq-add --replace (process)', () => {
  const rows = 'a\tMerge a (a)\nb\tMerge b (old)\nc\tMerge c (c)\t--fix\n';
  it('rewrites only the named row, keeping position and the --fix field', () => {
    const r = replaceSubject(rows, 'b', 'Merge b (new)', () => false);
    expect(r).toEqual({ text: 'a\tMerge a (a)\nb\tMerge b (new)\nc\tMerge c (c)\t--fix\n', old: 'Merge b (old)' });
    const f = replaceSubject(rows, 'c', 'Merge c (c2)', () => false);
    expect('text' in f && f.text).toBe('a\tMerge a (a)\nb\tMerge b (old)\nc\tMerge c (c2)\t--fix\n');
  });
  it('refuses an unqueued branch and the row being merged', () => {
    expect(replaceSubject(rows, 'zz', 's', () => false)).toHaveProperty('error');
    expect(replaceSubject(rows, 'a', 's', (b) => b === 'a')).toHaveProperty('error');
  });
  it('CLI rewrites the queue file atomically and prints old and new; refuses the in-flight head', () => {
    const dir = setup({});
    const q = join(dir, 'mq.queue');
    writeFileSync(q, rows);
    const run = (busy: string, subject: string, branch: string): { status: number | null; out: string; err: string } => {
      const r = spawnSync(TSX, [SCRIPT, 'replace', branch, subject], { cwd: dir, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MQ_QUEUE_FILE: q, MQ_REPLACE_BUSY: busy } });
      return { status: r.status, out: r.stdout, err: r.stderr };
    };
    const head = run('1', 'Merge a (a2)', 'a');
    expect(head.status).toBe(4);
    expect(readFileSync(q, 'utf8')).toBe(rows);
    const ok = run('1', 'Merge b (new)', 'b');
    expect(ok.status).toBe(0);
    expect(ok.out).toContain('old: Merge b (old)');
    expect(ok.out).toContain('new: Merge b (new)');
    expect(readFileSync(q, 'utf8')).toBe('a\tMerge a (a)\nb\tMerge b (new)\nc\tMerge c (c)\t--fix\n');
  });
});
