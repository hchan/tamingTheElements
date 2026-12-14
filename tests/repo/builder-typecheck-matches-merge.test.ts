import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planBuilder } from '../../tools/ci/check-builder';
import { buildCheckCommand } from '../../tools/ci/check-pc';
import { postMergeSteps } from '../../tools/ci/merge-queue-pure';

const all = (): boolean => true;
const read = (p: string): string => readFileSync(p, 'utf8');

/** merge:queue (no-laptop-gates, "typecheck only") runs `pnpm typecheck`; a builder's check must be that same command. */
describe('builder typecheck matches the merge:queue typecheck', () => {
  const mergeCmd = postMergeSteps('skip', ['tools/ci/x.ts'], all)[0] as string[];

  it('merge:queue runs `pnpm typecheck`, which is `tsc -b` (root tsconfig has files: [] plus references, so plain `tsc --noEmit` checks nothing)', () => {
    expect(mergeCmd).toEqual(['pnpm', 'typecheck']);
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts.typecheck).toBe('tsc -b');
    const root = JSON.parse(read('tsconfig.json')) as { files: unknown[]; references: unknown[] };
    expect(root.files).toEqual([]);
    expect(root.references.length).toBeGreaterThan(0);
  });
  it('the optimistic cheap check runs the same typecheck', () => {
    expect(postMergeSteps('optimistic', ['tools/ci/x.ts'], all)[0]).toEqual(mergeCmd);
  });
  it('check:builder runs the same typecheck command', () => {
    const steps = planBuilder(['docs/X.md'], all).steps;
    const full = steps.map((s) => ['pnpm', ...s]);
    expect(full).toContainEqual(mergeCmd);
  });
  it('check:pc runs the same typecheck command', () => {
    expect(buildCheckCommand(['docs/X.md'], all)).toContain(`corepack ${mergeCmd.join(' ')}`);
  });
  it('wp-implementer.md names `pnpm typecheck` and never `tsc --noEmit`', () => {
    const md = read('.claude/agents/wp-implementer.md');
    expect(md).toContain('corepack pnpm typecheck');
    expect(md).not.toMatch(/tsc\s+--noEmit/);
  });
});
