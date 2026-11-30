import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Docs cite repo files as `tools/...ts`, `src/...`, `docs/...md`; every cited path must exist. */
const root = resolve(import.meta.dirname, '../..');
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [],
  );

/** Docs kept as history that name files which no longer exist; each needs a reason. */
const HISTORY_DOCS: Record<string, string> = {
  'docs/WEBRTC-PLAN.md': 'retired 2026-11-19; banner says the files it names no longer exist',
};

const stripFences = (text: string): string => text.replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, '');

describe('docs code paths', () => {
  it('every backtick tools|tests|src|docs path in README, CLAUDE.md and docs/**/*.md exists', () => {
    const files = [join(root, 'README.md'), join(root, 'CLAUDE.md'), ...walk(join(root, 'docs'))].filter(
      (f) => existsSync(f) && !(f.slice(root.length + 1) in HISTORY_DOCS),
    );
    const missing: string[] = [];
    for (const file of files) {
      const text = stripFences(readFileSync(file, 'utf8'));
      for (const m of text.matchAll(/`((?:tools|tests|src|docs)\/[A-Za-z0-9._/-]+\.(?:ts|md|json|sh|mjs))`/g)) {
        const path = m[1] ?? '';
        if (!existsSync(join(root, path))) missing.push(`${file.slice(root.length + 1)}: ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
