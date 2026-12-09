import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
function mdIn(dir: string): string[] {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? mdIn(`${dir}/${e.name}`)
      : e.name.endsWith('.md')
        ? [`${dir}/${e.name}`]
        : [],
  );
}
// the .claude memory folder and ideas/{brainstorm,done,in-progress,epics} are left out (the ideas-links tests cover ideas).
const skillMds = readdirSync(resolve(root, '.claude/skills'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(resolve(root, `.claude/skills/${e.name}/SKILL.md`)))
  .map((e) => `.claude/skills/${e.name}/SKILL.md`);
const files = [
  'README.md',
  'CONTRIBUTING.md',
  'CLAUDE.md',
  'SECURITY.md',
  'ideas/README.md',
  ...mdIn('docs'),
  ...mdIn('.claude/rules'),
  ...mdIn('.claude/agents'),
  ...skillMds,
  ...mdIn('tools'),
  ...mdIn('.github'),
];

const linkRe = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

describe('scanned file list', () => {
  it('covers .claude and tools markdown', () => {
    expect(files).toContain('.claude/rules/coordinator-loop.md');
    expect(files).toContain('tools/assets/victory-warp/README.md');
  });
});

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

// Backticked directories (`tools/ci/`) and root files (`package.json`, `CLAUDE.md`).
// Directories are checked when their first segment is a real top-level directory, so a bare `done/` or
// `rng/` (a fragment, or a legacy name) is not a claim about the repo root.
// Build output, gitignored or retired locations never exist in a clean checkout; the rest of a path under
// a real top-level directory must exist.
const dirRe = /`((?:[A-Za-z0-9_.-]+\/)+)`/g;
const notInCheckout = new Set(['.scratch', '.oracle', 'war', 'dist', 'dist-pages', 'dist-itch', 'out']);
const topDirs = new Set(
  readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name),
);
// Root files: well-known config names, plus UPPERCASE docs (also found bare under docs/).
const rootFileRe =
  /`((?:[A-Z][A-Z0-9_-]*\.md|package\.json|pnpm-[a-z-]+\.yaml|tsconfig[a-z.-]*\.json|(?:vite|vitest|playwright|eslint)[a-z.-]*\.(?:ts|js|mjs|cjs)|\.dependency-cruiser\.cjs|\.gitignore|\.prettierrc[a-z.]*))`/g;
const docNames = new Set(files.map((f) => f.split('/').pop() ?? ''));

function deadDirAndRootPaths(file: string, raw: string): string[] {
  if (/^>\s*\*\*Retired/m.test(raw.split('\n').slice(0, 6).join('\n'))) return [];
  const text = raw.replace(/```[\s\S]*?```/g, '');
  const dead: string[] = [];
  for (const m of text.matchAll(dirRe)) {
    const p = m[1] ?? '';
    const top = p.split('/')[0] ?? '';
    if (!topDirs.has(top) || notInCheckout.has(top)) continue;
    // test-results/ and tests/visual/__baselines__/ are generated or Linux-only (not in a Mac checkout).
    if (top === 'test-results' || p.startsWith('tests/visual/__baselines__/')) continue;
    if (!existsSync(resolve(root, p))) dead.push(p);
  }
  for (const m of text.matchAll(rootFileRe)) {
    const p = m[1] ?? '';
    if (!existsSync(resolve(root, p)) && !docNames.has(p)) dead.push(p);
  }
  return dead;
}

describe('backticked directories and root files', () => {
  it.each(files)('%s: backticked directories and root files exist', (file) => {
    expect(deadDirAndRootPaths(file, readFileSync(resolve(root, file), 'utf8'))).toEqual([]);
  });

  it('flags a dead directory and a dead root file', () => {
    expect(
      deadDirAndRootPaths(
        'docs/X.md',
        'see `tools/nope-xyz/`, `tools/ci/`, `package.json`, `NOPE-XYZ.md`, `war/`, `done/`',
      ),
    ).toEqual(['tools/nope-xyz/', 'NOPE-XYZ.md']);
  });
});

function deadBacktickPaths(file: string, raw: string): string[] {
  // A retired doc is history: it names files that no longer exist on purpose.
  if (/^>\s*\*\*Retired/m.test(raw.split('\n').slice(0, 6).join('\n'))) return [];
  const text = raw.replace(/```[\s\S]*?```/g, '');
  const dead: string[] = [];
  for (const m of text.matchAll(pathRe)) {
    const p = m[1] ?? '';
    if (/^\.claude\/[^/]*\.(?:on|target)$/.test(p) || deadAllowlist.has(`${file} ${p}`)) continue; // .on and .target flags are gitignored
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
