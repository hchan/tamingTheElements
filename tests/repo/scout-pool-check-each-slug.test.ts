import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classedCandidates } from '../../tools/ci/pool-check';
import { scoutBriefProblems } from '../../tools/ci/scout-brief-check';

describe('scout brief check', () => {
  it('flags slugs without a pool:check result', () => {
    expect(scoutBriefProblems('- foo-bar: do a thing')).toEqual(['foo-bar: no pool:check result']);
  });
  it('accepts clean results and requires blocked exits to be marked', () => {
    expect(scoutBriefProblems('- a-b pool:check exit 0')).toEqual([]);
    expect(scoutBriefProblems('- a-b pool:check exit 11')).toEqual(['a-b: exit 11 but not marked dropped/blocked']);
    expect(scoutBriefProblems('- a-b pool:check exit 10 dropped')).toEqual([]);
  });
});

describe('scout:check wiring', () => {
  it('has a package script and is named in the coordinator loop', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['scout:check']).toBe('tsx tools/ci/scout-brief-check.ts');
    expect(readFileSync('.claude/rules/coordinator-loop.md', 'utf8')).toContain('pnpm scout:check');
  });
});

describe('planner prompt', () => {
  it('tells planners to run pool:check on each slug and drop exit 10', () => {
    const t = readFileSync('.claude/agents/small-planner.md', 'utf8');
    expect(t).toContain('run `pnpm pool:check <slug>` on every proposed slug');
    expect(t).toContain('drop any that exits 10');
  });
});

describe('classedCandidates tolerance', () => {
  it('does not throw when an idea file vanishes between listing and reading', () => {
    const top = mkdtempSync(join(tmpdir(), 'pool-enoent-'));
    try {
      const d = join(top, 'ideas/brainstorm');
      mkdirSync(d, { recursive: true });
      writeFileSync(join(d, 'ok.md'), '---\nstatus: idea\nadded: 2026-11-29\n---\n# ok\n');
      // dangling symlink: listed by readdir, ENOENT on read
      symlinkSync(join(top, 'gone.md'), join(d, 'ghost.md'));
      expect(() => classedCandidates(top, new Map(), false)).not.toThrow();
    } finally { rmSync(top, { recursive: true, force: true }); }
  });
});
