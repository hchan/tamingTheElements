import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fastLintFiles, ideasChanged, repoNeedsFull } from '../../tools/ci/gate-fast';

const real = 'tools/ci/gate-fast.ts';

describe('fastLintFiles', () => {
  it.each(['package.json', 'eslint.config.js', 'tsconfig.json', 'pnpm-lock.yaml'])('returns undefined when %s changed', (f) => {
    expect(fastLintFiles([f, real], () => true)).toBeUndefined();
  });
  it('drops .md files', () => {
    expect(fastLintFiles(['docs/TESTING.md', real], () => true)).toEqual([real]);
  });
  it('drops a .ts file that does not exist', () => {
    expect(fastLintFiles(['src/core/gone-file.ts', real], existsSync)).toEqual([real]);
  });
  it('keeps a .ts file that exists', () => {
    expect(fastLintFiles([real], existsSync)).toEqual([real]);
  });
});

describe('repoNeedsFull', () => {
  it('is true when any path is outside src/', () => {
    expect(repoNeedsFull(['src/core/a.ts', 'docs/X.md'])).toBe(true);
  });
  it('is false when every path is under src/', () => {
    expect(repoNeedsFull(['src/core/a.ts', 'src/scenes/b.ts'])).toBe(false);
  });
});

describe('ideasChanged', () => {
  it('is true only for paths under ideas/', () => {
    expect(ideasChanged(['src/a.ts', 'ideas/brainstorm/x.md'])).toBe(true);
    expect(ideasChanged(['src/a.ts', 'docs/ideas/x.md', 'tests/ideas/y.ts'])).toBe(false);
  });
});
