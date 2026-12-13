import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// Every backticked `*.ts` inside a `[fact: ...]` tag in docs/*.md must name a git-tracked file
// (by full path or basename), so a renamed or deleted source file cannot leave a stale citation.
const tracked = execFileSync('git', ['ls-files', '*.ts'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter(Boolean);
const baseNames = new Set(tracked.map((p) => p.slice(p.lastIndexOf('/') + 1)));
const paths = new Set(tracked);

// Leading form: `[fact: `a.ts`]`. Trailing form: a backticked `a.ts` followed within the same
// clause (no brackets, at most 60 characters) by a bare `[fact]` tag.
export function factCitedFiles(line: string): string[] {
  const out: string[] = [];
  for (const tag of line.matchAll(/\[fact:([^\]]*)\]/g))
    for (const m of (tag[1] ?? '').matchAll(/`([^`\s]+\.ts)`/g)) out.push(m[1] as string);
  for (const m of line.matchAll(/`([^`\s]+\.ts)`[^[\]]{0,60}?\[fact\b/g)) out.push(m[1] as string);
  return out;
}

describe('docs fact citations name real files', () => {
  it('every `*.ts` inside [fact: ...] exists', () => {
    const bad: string[] = [];
    for (const f of readdirSync(join(root, 'docs')).filter((n) => n.endsWith('.md'))) {
      const lines = readFileSync(join(root, 'docs', f), 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const file of factCitedFiles(line))
          if (!paths.has(file) && !baseNames.has(file))
            bad.push(`docs/${f}:${String(i + 1)} ${file}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('the matcher catches leading and trailing forms', () => {
    expect(factCitedFiles('as `gone-xyz.ts` `busy` [fact]')).toEqual(['gone-xyz.ts']);
    expect(factCitedFiles('limit 64 [fact: `gone-abc.ts`]')).toEqual(['gone-abc.ts']);
    expect(factCitedFiles('`a.ts` is unrelated. See [x] [fact]')).toEqual([]);
    expect(factCitedFiles('plain `a.ts` text')).toEqual([]);
  });
});
