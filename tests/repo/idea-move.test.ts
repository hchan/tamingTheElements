import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadIdeaFiles, planMove, rewriteDocPaths, rewriteIdeaPaths, selectRewriteFiles, suggestRepoint } from '../../tools/ci/idea-move';

const files = {
  'brainstorm/a.md': '---\nstatus: idea\n---\nsee [b](b.md) and [self](a.md#x)\n```\n[k](a.md)\n```\n',
  'brainstorm/b.md': 'link [a](a.md) [a2](../brainstorm/a.md "t") `[c](a.md)` [web](https://x/a.md)\n',
  'done/c.md': 'old [a](../brainstorm/a.md#frag) [b](../brainstorm/b.md) [d](../done/d.md)\n', 'done/d.md': 'x\n',
};

describe('idea:move planMove', () => {
  const p = planMove(files, 'a', 'done');
  it('renames and sets status', () => {
    expect(p.to).toBe('done/a.md');
    expect(p.files['brainstorm/a.md']).toBeUndefined();
    expect(p.files['done/a.md']).toContain('status: done');
  });
  it('repoints inbound links in all styles, keeps fragments, skips code and urls', () => {
    expect(p.files['brainstorm/b.md']).toBe('link [a](../done/a.md) [a2](../done/a.md "t") `[c](a.md)` [web](https://x/a.md)\n');
    expect(p.files['done/c.md']).toBe('old [a](a.md#frag) [b](../brainstorm/b.md) [d](../done/d.md)\n');
  });
  it('repoints outbound sibling links of the moved file, self links and keeps fenced text', () => {
    expect(p.files['done/a.md']).toContain('[b](../brainstorm/b.md) and [self](a.md#x)');
    expect(p.files['done/a.md']).toContain('[k](a.md)');
  });
  it('suggests a repoint for a dangling link', () => {
    expect(suggestRepoint(Object.keys(p.files), 'brainstorm/b.md', 'a.md')).toBe('../done/a.md');
    expect(suggestRepoint(Object.keys(p.files), 'brainstorm/b.md', 'zzz.md')).toBeNull();
  });
});

describe('idea:move planMove round trip', () => {
  it('moving done -> brainstorm -> done leaves every inbound link resolving and restores the text', () => {
    const start = { 'done/x.md': 'status: done\n', 'brainstorm/y.md': 'a [x](../done/x.md) b [x2](../done/x.md#f) c [x3](../done/x.md "t")\n', 'in-progress/z.md': '[x](../done/x.md)\n' };
    const back = planMove(start, 'x', 'brainstorm');
    expect(back.files['brainstorm/y.md']).toBe('a [x](x.md) b [x2](x.md#f) c [x3](x.md "t")\n');
    expect(back.files['in-progress/z.md']).toBe('[x](../brainstorm/x.md)\n');
    const again = planMove(back.files, 'x', 'done');
    expect(again.files['brainstorm/y.md']).toBe(start['brainstorm/y.md']);
    expect(again.files['in-progress/z.md']).toBe(start['in-progress/z.md']);
  });
});

describe('idea:move rewriteDocPaths', () => {
  it('repoints backtick ideas/<folder>/<slug>.md citations in docs, only for the exact moved file', () => {
    const t = 'see `ideas/brainstorm/a.md` and `ideas/brainstorm/a.md#x` but not `ideas/brainstorm/ab.md` or `ideas/done/a.md`\n';
    expect(rewriteDocPaths(t, 'brainstorm/a.md', 'done/a.md')).toBe(
      'see `ideas/done/a.md` and `ideas/done/a.md#x` but not `ideas/brainstorm/ab.md` or `ideas/done/a.md`\n');
  });
});

describe('idea:move epics and bare path references', () => {
  const start = {
    'brainstorm/a.md': '---\nstatus: idea\n---\nbody\n',
    'epics/e.md': '- [a](../brainstorm/a.md): x\n- Members: [a](../brainstorm/a.md), [b](../done/b.md)\n',
    'done/c.md': '---\nstatus: done\nparent: ../brainstorm/a.md\n---\nRemaining: x. Parent: ../brainstorm/a.md. Not `../brainstorm/a.md` or ../brainstorm/ab.md\n',
    'done/b.md': 'x\n',
  };
  const p = planMove(start, 'a', 'done');
  it('repoints links in ideas/epics', () => {
    expect(p.files['epics/e.md']).toBe('- [a](../done/a.md): x\n- Members: [a](../done/a.md), [b](../done/b.md)\n');
  });
  it('repoints front-matter and prose path references, not code or other files', () => {
    expect(p.files['done/c.md']).toContain('parent: a.md\n');
    expect(p.files['done/c.md']).toContain('Parent: a.md. Not `../brainstorm/a.md` or ../brainstorm/ab.md');
  });
  it('never treats an epic as the move source', () => {
    expect(() => planMove({ 'epics/z.md': 'x\n' }, 'z', 'done')).toThrow(/not found/);
  });
});

describe('idea:move loadIdeaFiles', () => {
  it('loads ideas/epics scan-only: epic links are repointed and the epic is never a move source', () => {
    const tmp = join(process.cwd(), '.scratch', 'idea-move-loader-test');
    rmSync(tmp, { recursive: true, force: true });
    for (const d of ['brainstorm', 'done', 'epics']) mkdirSync(join(tmp, d), { recursive: true });
    writeFileSync(join(tmp, 'brainstorm', 'x.md'), '# X\n');
    writeFileSync(join(tmp, 'epics', 'e.md'), '# E\n[x](../brainstorm/x.md)\n');
    try {
      const loaded = loadIdeaFiles(tmp);
      expect(Object.keys(loaded).sort()).toEqual(['brainstorm/x.md', 'epics/e.md']);
      const p = planMove(loaded, 'x', 'done');
      expect(p.files['epics/e.md']).toBe('# E\n[x](../done/x.md)\n');
      expect(p.from).toBe('brainstorm/x.md');
      expect(() => planMove(loaded, 'e', 'done')).toThrow(/not found/);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  });
});

describe('idea:move tree-wide path rewrite', () => {
  it('rewrites absolute, ./ and ../ citations of the exact slug, keeps fragments, skips other slugs and folders', () => {
    const t = "'ideas/brainstorm/a.md' ../ideas/brainstorm/a.md#x ideas/brainstorm/ab.md ideas/done/a.md ideas/brainstorm/a.mdx";
    expect(rewriteIdeaPaths(t, 'a', 'brainstorm', 'in-progress')).toBe(
      "'ideas/in-progress/a.md' ../ideas/in-progress/a.md#x ideas/brainstorm/ab.md ideas/done/a.md ideas/brainstorm/a.mdx");
  });
  it('selects docs, tests, tools, src/game, src/ui, ideas and .claude but only reports src/core', () => {
    const cited = ['docs/A.md', 'tests/e2e/x.spec.ts', 'tools/ci/k.json', 'src/game/g.ts', 'src/ui/u.ts', 'ideas/done/z.md', '.claude/r.md', 'src/core/c.ts', 'README.md'];
    const sel = selectRewriteFiles(cited);
    expect(sel.rewrite).toEqual(['docs/A.md', 'tests/e2e/x.spec.ts', 'tools/ci/k.json', 'src/game/g.ts', 'src/ui/u.ts', 'ideas/done/z.md', '.claude/r.md']);
    expect(sel.core).toEqual(['src/core/c.ts']);
  });
});
