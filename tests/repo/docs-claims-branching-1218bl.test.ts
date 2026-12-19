import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/BRANCHING.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/BRANCHING.md claims', () => {
  it('pnpm scripts named in the doc exist in package.json', () => {
    const named = new Set([...doc.matchAll(/`pnpm ([a-z:]+)`/g)].map((m) => m[1] as string));
    for (const s of ['gate:fast', 'lint', 'typecheck', 'test', 'build']) {
      expect(named.has(s), `doc names ${s}`).toBe(true);
      expect(pkg.scripts[s], s).toBeDefined();
    }
    expect(doc).toContain('pnpm e2e');
    expect(pkg.scripts.e2e).toBeDefined();
  });

  it('linked docs and anchors exist', () => {
    for (const f of ['TESTING.md', 'DEPLOYMENT.md', 'OPTIMISTIC-CI.md']) {
      expect(doc, f).toContain(`(${f}`);
      expect(existsSync(`docs/${f}`), f).toBe(true);
    }
    expect(doc).toContain('OPTIMISTIC-CI.md#cadence');
    expect(read('docs/OPTIMISTIC-CI.md')).toContain('## Cadence (canonical)');
  });

  it('Actions claims: cron, manual dispatch, detached checkout of the long-gate sha, no e2e job', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toContain('cron:');
    expect(ci).toContain('workflow_dispatch:');
    expect(ci).toContain('git checkout --detach "$SHA"');
    expect(ci).toContain('tools/ci/long-gate-verdict.ts');
    expect(existsSync('tools/ci/long-gate-verdict.ts')).toBe(true);
    expect(ci).not.toMatch(/^ {2}e2e:/m);
  });

  it('dispatchPages exists; drift: it is defined in nightly-push.ts and only used by push-slot.ts', () => {
    // Doc says "`dispatchPages` in `tools/ci/push-slot.ts`"; code truth: defined in
    // tools/ci/nightly-push.ts, imported and called by push-slot.ts.
    expect(read('tools/ci/nightly-push.ts')).toContain('export function dispatchPages');
    const slot = read('tools/ci/push-slot.ts');
    expect(slot).toContain('dispatchPages');
    expect(slot).not.toContain('export function dispatchPages');
  });

  it('worktree rules: scratch is gitignored, builder flow starts with git merge main, merge subject form is used', () => {
    expect(read('.gitignore')).toMatch(/^\.scratch\/$/m);
    const agent = read('.claude/agents/wp-implementer.md');
    expect(agent).toContain('git merge main');
    expect(doc).toContain('.claude/agents/wp-implementer.md');
    expect(doc).toContain('Merge <what it does> (<WP id>)');
    expect(read('CLAUDE.md')).toContain('Merge <what> (<WP id>)');
    expect(doc).toContain('git revert -m 1');
  });
});
