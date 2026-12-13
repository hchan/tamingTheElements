import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Docs cite repo files as `tools/...ts`, `src/...`, `docs/...md`; every cited path must exist. Tool READMEs (every tracked README*.md under tools) are in scope. */
import { repoRoot as root } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

/** Docs kept as history that name files which no longer exist; each needs a reason. */
const HISTORY_DOCS: Record<string, string> = {
  'docs/WEBRTC-PLAN.md': 'retired 2026-11-19; banner says the files it names no longer exist',
};

const CODE_PATH_RE = /`((?:tools|tests|src|docs)\/[A-Za-z0-9._/-]+\.(?:ts|mts|cjs|tsx|py|txt|yml|md|json|sh|mjs))`/g;

const stripFences = (text: string): string => text.replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, '');

describe('docs code paths', () => {
  const findMissing = (files: string[]): string[] => {
    const missing: string[] = [];
    for (const file of files) {
      const text = stripFences(readFileSync(file, 'utf8'));
      for (const m of text.matchAll(CODE_PATH_RE)) {
        const path = m[1] ?? '';
        if (!existsSync(join(root, path))) missing.push(`${file.slice(root.length + 1)}: ${path}`);
      }
    }
    return missing;
  };

  it('every backtick tools|tests|src|docs path in README, CLAUDE.md and docs/**/*.md exists', () => {
    const files = [join(root, 'README.md'), join(root, 'CLAUDE.md'), ...walkFiles(join(root, 'docs'), '.md')].filter(
      (f) => existsSync(f) && !(f.slice(root.length + 1) in HISTORY_DOCS),
    );
    expect(findMissing(files)).toEqual([]);
  });

  it('every backtick path in .claude/rules, .claude/skills/**/SKILL.md and .claude/agents exists', () => {
    const claude = join(root, '.claude');
    const files = [
      ...walkFiles(join(claude, 'rules'), '.md'),
      ...walkFiles(join(claude, 'agents'), '.md'),
      ...walkFiles(join(claude, 'skills'), 'SKILL.md'),
    ];
    expect(files.length).toBeGreaterThan(0);
    expect(findMissing(files)).toEqual([]);
  });

  it('every backtick path in git-tracked tools/**/README*.md exists', () => {
    const files = execFileSync('git', ['ls-files', 'tools'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => /(^|\/)README[^/]*\.md$/.test(f) && !f.includes('node_modules'))
      .map((f) => join(root, f))
      .filter((f) => existsSync(f));
    expect(files.length).toBeGreaterThan(0);
    expect(findMissing(files)).toEqual([]);
  });

  it('the path regex covers mts, cjs, tsx, py, txt and yml references', () => {
    for (const ext of ['mts', 'cjs', 'tsx', 'py', 'txt', 'yml']) {
      const hit = [...`see \`tools/x/y.${ext}\``.matchAll(CODE_PATH_RE)].map((m) => m[1]);
      expect(hit).toEqual([`tools/x/y.${ext}`]);
    }
  });
});
