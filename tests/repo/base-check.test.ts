import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canReset, classifyBase, fixAction, describeBase, shaReport, staleForkWarning } from '../../tools/ci/base-check';

describe('base-check', () => {
  it('shaReport always carries both shas and fails when a commit-free HEAD differs from main', () => {
    const ok = shaReport('aaa', 'aaa', 0);
    expect(ok.ok).toBe(true);
    expect(ok.lines.join('\n')).toContain('HEAD aaa');
    expect(ok.lines.join('\n')).toContain('main aaa');
    const bad = shaReport('aaa', 'bbb', 0);
    expect(bad.ok).toBe(false);
    expect(bad.lines.join('\n')).toContain('HEAD aaa');
    expect(bad.lines.join('\n')).toContain('main bbb');
    expect(bad.lines.join('\n')).toContain('MISMATCH');
    expect(shaReport('aaa', 'bbb', 2).ok).toBe(true);
  });
  it('classifies fresh, behind and diverged bases', () => {
    expect(classifyBase(0, 0)).toEqual({ kind: 'fresh' });
    expect(classifyBase(3, 0)).toEqual({ kind: 'fresh' });
    expect(classifyBase(0, 120)).toEqual({ kind: 'behind', behind: 120 });
    expect(classifyBase(2, 5)).toEqual({ kind: 'diverged', ahead: 2, behind: 5 });
  });
  it('describes each verdict on one line', () => {
    expect(describeBase(classifyBase(0, 0))).toBe('fresh');
    expect(describeBase(classifyBase(0, 7))).toBe('behind 7');
    expect(describeBase(classifyBase(1, 7))).toBe('diverged: 1 own commits, 7 behind');
  });
  it('warns only when more than 20 first-parent commits behind', () => {
    expect(staleForkWarning(0)).toBeNull();
    expect(staleForkWarning(20)).toBeNull();
    const w = staleForkWarning(21) ?? '';
    expect(w).toContain('21');
    expect(w).toContain('rebase');
  });
  it('resets only a clean worktree that is purely behind', () => {
    expect(canReset(classifyBase(0, 7), false)).toBe(true);
    expect(canReset(classifyBase(0, 7), true)).toBe(false);
    expect(canReset(classifyBase(1, 7), false)).toBe(false);
    expect(canReset(classifyBase(0, 0), false)).toBe(false);
  });
  it('fix resets a clean behind tree, rebases a clean diverged tree and refuses a dirty one', () => {
    expect(fixAction(classifyBase(0, 7), false)).toBe('reset');
    expect(fixAction(classifyBase(2, 7), false)).toBe('rebase');
    expect(fixAction(classifyBase(2, 7), true)).toBe('none');
    expect(fixAction(classifyBase(0, 7), true)).toBe('none');
    expect(fixAction(classifyBase(0, 0), false)).toBe('none');
    expect(fixAction(classifyBase(3, 0), false)).toBe('none');
  });
  it('the builder brief tells agents to run the base check', () => {
    expect(readFileSync('.claude/agents/wp-implementer.md', 'utf8')).toContain('pnpm base:check --fix');
  });
  it('package.json has the base:check script', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['base:check']).toBe('tsx tools/ci/base-check.ts');
  });
});
