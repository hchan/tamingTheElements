import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
import { repoEntries } from './helpers/repo-files';
const repoMap = readFileSync(resolve(root, 'docs/REPO-MAP.md'), 'utf8');

const topLevelDirs = [
  ...new Set(
    execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
      .split('\n')
      .filter((f) => f.includes('/'))
      .map((f) => f.slice(0, f.indexOf('/'))),
  ),
];
const srcDirs = repoEntries(root, 'src').filter((d) =>
  statSync(resolve(root, 'src', d)).isDirectory(),
);

describe('docs/REPO-MAP.md', () => {
  it.each(topLevelDirs)('mentions top-level dir %s', (dir) => {
    expect(repoMap).toContain(`\`${dir}/`);
  });

  it.each(srcDirs)('mentions src dir %s', (dir) => {
    expect(repoMap).toContain(`src/${dir}/`);
  });

  it('has one row per path cell', () => {
    const cells = [...repoMap.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1] as string);
    const dupes = cells.filter((c, i) => cells.indexOf(c) !== i);
    expect([...new Set(dupes)]).toEqual([]);
  });

  const trackedSubdirs = (parent: string): string[] => [
    ...new Set(
      execFileSync('git', ['ls-files', parent], { cwd: root, encoding: 'utf8', timeout: 60_000 })
        .split('\n')
        .filter((f) => f.slice(parent.length + 1).includes('/'))
        .map((f) => f.slice(0, f.indexOf('/', parent.length + 1))),
    ),
  ];
  const workflows = readdirSync(resolve(root, '.github/workflows')).filter((f) =>
    /\.ya?ml$/.test(f),
  );

  it.each(workflows)('names workflow %s', (file) => {
    expect(repoMap).toContain(file);
  });

  it.each([
    ...trackedSubdirs('src/core'),
    ...trackedSubdirs('tools'),
    ...trackedSubdirs('tests'),
  ])('mentions folder %s/', (dir) => {
    expect(repoMap).toContain(`${dir}/`);
  });

  it('only names backticked directories that exist', () => {
    const missing = [...repoMap.matchAll(/`([^`\s]+\/)`/g)]
      .map((m) => m[1] as string)
      .filter((p) => !p.startsWith('http') && !p.includes('*') && !p.includes('<'))
      .filter((p) => !existsSync(resolve(root, p)));
    expect(missing).toEqual([]);
  });

  it('names only test and spec files that are tracked', () => {
    const tracked = new Set(
      execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
        .split('\n')
        .map((f) => f.slice(f.lastIndexOf('/') + 1)),
    );
    const dead = [...new Set([...repoMap.matchAll(/`([^`\s*<>{}]+\.(?:spec|test)\.ts)`/g)].map((m) => m[1] as string))].filter(
      (n) => !tracked.has(n.slice(n.lastIndexOf('/') + 1)),
    );
    expect(dead).toEqual([]);
  });
});
