import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Project names declared as `name: '...'` in vitest.config.ts. */
export function projectNames(config: string): Set<string> {
  return new Set([...config.matchAll(/\bname:\s*'([^']+)'/g)].map((m) => m[1] ?? ''));
}

/** Words after `--project ` (space form is Vitest; `--project=x` is Playwright and ignored). */
export function projectWords(text: string): string[] {
  return [...text.matchAll(/--project[ \t]+([A-Za-z0-9_-]+)/g)].map((m) => m[1] ?? '');
}

function docFiles(): string[] {
  const out = execFileSync('git', ['ls-files', 'docs', 'README.md', 'CONTRIBUTING.md', 'CLAUDE.md', '.claude/skills'], { encoding: 'utf8', timeout: 60_000 });
  return out.split('\n').filter((f) => f.endsWith('.md'));
}

describe('docs name only real Vitest projects after --project', () => {
  const known = projectNames(readFileSync('vitest.config.ts', 'utf8'));

  it('finds the projects in vitest.config.ts', () => {
    expect(known.has('core')).toBe(true);
    expect(known.has('dom')).toBe(true);
  });

  it('flags an unknown name on a synthetic string (self-check)', () => {
    const bad = projectWords('run `vitest run --project unit` and `--project dom`').filter((w) => !known.has(w));
    expect(bad).toEqual(['unit']);
    expect(projectWords('playwright --project=chromium')).toEqual([]);
  });

  it('every --project <word> in the docs is a known project', () => {
    const bad: string[] = [];
    for (const file of docFiles()) {
      for (const word of projectWords(readFileSync(file, 'utf8'))) {
        if (!known.has(word)) bad.push(`${file}: --project ${word}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
