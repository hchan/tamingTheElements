import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
function mdIn(dir: string): string[] {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? mdIn(`${dir}/${e.name}`)
      : e.name.endsWith('.md')
        ? [`${dir}/${e.name}`]
        : [],
  );
}
const files = ['README.md', 'CONTRIBUTING.md', 'CLAUDE.md', ...mdIn('docs')];

const linkRe = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

describe('markdown links', () => {
  it.each(files)('%s: relative links resolve', (file) => {
    const text = readFileSync(resolve(root, file), 'utf8').replace(/```[\s\S]*?```/g, '');
    const broken: string[] = [];
    for (const m of text.matchAll(linkRe)) {
      const target = m[1] ?? '';
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue;
      const path = target.split('#')[0] ?? '';
      if (path && !existsSync(resolve(root, dirname(file), path))) broken.push(target);
    }
    expect(broken).toEqual([]);
  });
});

// Backticked repo paths in docs must exist (ideas move between folders, so they match by file name).
const pathRe =
  /`((?:src|tests|tools|docs|ideas|public|\.claude|\.github)\/[A-Za-z0-9_./-]*\.[A-Za-z0-9]+)`/g;
// Known dead path, on one allowlist entry. docs/REPO-MAP.md is a shared file, fix it there then drop this entry.
const deadAllowlist = new Set<string>();

function ideaExists(name: string): boolean {
  return ['brainstorm', 'in-progress', 'done', 'epics'].some((d) =>
    existsSync(resolve(root, 'ideas', d, name)),
  );
}

function deadBacktickPaths(file: string, raw: string): string[] {
  // A retired doc is history: it names files that no longer exist on purpose.
  if (/^>\s*\*\*Retired/m.test(raw.split('\n').slice(0, 6).join('\n'))) return [];
  const text = raw.replace(/```[\s\S]*?```/g, '');
  const dead: string[] = [];
  for (const m of text.matchAll(pathRe)) {
    const p = m[1] ?? '';
    if (/^\.claude\/[^/]*\.on$/.test(p) || deadAllowlist.has(`${file} ${p}`)) continue; // .on flags are gitignored
    const ok = p.startsWith('ideas/')
      ? ideaExists(p.split('/').pop() ?? '') || existsSync(resolve(root, p))
      : existsSync(resolve(root, p));
    if (!ok) dead.push(p);
  }
  return dead;
}

describe('backticked repo paths', () => {
  it.each(files)('%s: backticked file paths exist', (file) => {
    expect(deadBacktickPaths(file, readFileSync(resolve(root, file), 'utf8'))).toEqual([]);
  });

  it('flags a dead path', () => {
    expect(
      deadBacktickPaths('docs/X.md', 'see `src/game/nope-xyz.ts` and `src/core/index.ts`'),
    ).toEqual(['src/game/nope-xyz.ts']);
  });
});
