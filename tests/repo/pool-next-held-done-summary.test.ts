import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { countCandidates, heldDoneOf } from '../../tools/ci/coord-tick';
import { heldDoneLine, orderNextLines, staleIdeasLine } from '../../tools/ci/pool-check-next';

const base = { candidates: 'candidate a [small]', blocked: ['blocked h: done on unmerged branch'], summary: [], rest: [] };

describe('pool-next-held-done-summary (pure)', () => {
  it('orders stale line, held-done line, then candidates', () => {
    const held = heldDoneLine([{ slug: 'h', branch: 'worktree-agent-a5c6b43c726afebc4' }, { slug: 'k', branch: 'feat' }]);
    expect(held).toBe('held-done 2: h (a5c6b43c), k (feat)');
    const lines = orderNextLines({ ...base, stale: staleIdeasLine(['x']), held });
    expect(lines.slice(0, 3)).toEqual([staleIdeasLine(['x']), held, 'candidate a [small]']);
    expect(lines).toContain('blocked h: done on unmerged branch');
  });
  it('none gives no line', () => {
    expect(heldDoneLine([])).toBeUndefined();
    expect(orderNextLines({ ...base, held: heldDoneLine([]) })[0]).toBe('candidate a [small]');
  });
  it('coord-tick finds the line and countCandidates counts only candidates', () => {
    const l = heldDoneLine([{ slug: 'h', branch: 'feat' }]) as string;
    expect(heldDoneOf(`${l}\ncandidate z [small]`)).toBe(l);
    expect(heldDoneOf('candidate z [small]')).toBeUndefined();
    expect(countCandidates(`${l}\ncandidate z [small]`)).toBe(1);
    expect(countCandidates(`${l}\nnone`)).toBe(0);
  });
});

describe('pool:check --next held-done line (CLI in a temp repo)', () => {
  const scratch = join(process.cwd(), '.scratch', 'pool-next-held-done-cli-test');
  mkdirSync(scratch, { recursive: true });
  const dirs: string[] = [];
  afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
  const make = (held: boolean): string => {
    const repo = mkdtempSync(join(scratch, 'repo-'));
    dirs.push(repo);
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: scratch };
    const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', env, timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
    const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/foo.md', '---\nstatus: idea\n---\n# foo\n\nDo the foo thing.\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    if (held) {
      g('checkout', '-q', '-b', 'feat-foo');
      put('ideas/done/foo.md', '---\nstatus: done\n---\n# foo\n');
      g('add', '-A'); g('commit', '-q', '-m', 'finish foo');
      g('checkout', '-q', 'main');
    }
    return repo;
  };
  const next = (repo: string): string => spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, TTE_POOL_BATTERY: '90', GIT_CEILING_DIRECTORIES: scratch }, timeout: 120_000 }).stdout;

  it('prints held-done 1 for a done file on an unmerged branch', () => {
    const out = next(make(true));
    expect(out).toContain('held-done 1: foo (feat-foo)');
    expect(out).toContain('blocked foo: done on unmerged branch');
  });
  it('control: no unmerged branch, no held-done line', () => {
    expect(next(make(false))).not.toContain('held-done');
  });
});
