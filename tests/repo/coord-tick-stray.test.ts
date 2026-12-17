import { describe, expect, it } from 'vitest';
import { strayIdeasLine } from '../../tools/ci/coord-tick-stray';
import { tick, STEPS, type Runner } from '../../tools/ci/coord-tick';

describe('strayIdeasLine', () => {
  it('is null for empty or tracked-only status', () => {
    expect(strayIdeasLine('')).toBeNull();
    expect(strayIdeasLine(' M ideas/done/a.md\nA  ideas/b.md\n')).toBeNull();
  });
  it('names untracked files and the fix', () => {
    const l = strayIdeasLine('?? ideas/brainstorm/x.md\n M ideas/y.md\n');
    expect(l).toContain('(1): ideas/brainstorm/x.md');
    expect(l).toContain('move into a worktree commit or delete');
    expect(l).not.toContain('y.md');
  });
  it('names at most 5 and counts the rest', () => {
    const out = [1, 2, 3, 4, 5, 6, 7].map((n) => `?? ideas/brainstorm/f${String(n)}.md`).join('\n');
    const l = strayIdeasLine(out) as string;
    expect(l).toContain('f5.md');
    expect(l).not.toContain('f6.md');
    expect(l).toContain('(+2 more)');
  });
});

describe('tick stray line', () => {
  const run: Runner = (cmd) => ({ code: 0, out: cmd === STEPS.next ? '3 launchable' : '' });
  const base = { run, load1: () => 1, mergesSinceLastTick: () => 0 };
  it('adds exactly one warning only when untracked files exist', () => {
    expect(tick({ ...base, strayIdeas: () => '' }).filter((l) => l.startsWith('WARN stray'))).toHaveLength(0);
    expect(tick({ ...base }).filter((l) => l.startsWith('WARN stray'))).toHaveLength(0);
    expect(tick({ ...base, strayIdeas: () => '?? ideas/a.md\n' }).filter((l) => l.startsWith('WARN stray'))).toHaveLength(1);
    expect(() => tick({ ...base, strayIdeas: () => { throw new Error('x'); } })).not.toThrow();
  });
});
