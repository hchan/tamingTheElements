import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaFolders } from './ideas-folders';

/** Prose claims in CONTRIBUTING.md and ideas/README.md match the repo (source-text based). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const WORDS: Record<string, number> = { Two: 2, Three: 3, Four: 4, Five: 5 };

describe('ideas/README.md claims', () => {
  const readme = read('ideas/README.md');
  it('the folder count it states equals the folder bullets it lists and the real folders', () => {
    const said = WORDS[/^(\w+) folders say where an idea stands/m.exec(readme)?.[1] ?? ''];
    const bullets = [...readme.matchAll(/^- `([a-z-]+)\/`:/gm)].map((m) => m[1]);
    expect(said).toBe(bullets.length);
    expect(bullets.sort()).toEqual(ideaFolders(resolve(root, 'ideas')));
  });
  it('its front matter templates carry the required priority line and the epic status', () => {
    const blocks = [...readme.matchAll(/```\n---\n([\s\S]*?)\n---\n```/g)].map((m) => m[1] ?? '');
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const b of blocks) expect(b).toMatch(/^priority: /m);
    expect(blocks[1]).toContain('epic');
  });
});

describe('CONTRIBUTING.md claims', () => {
  it('the check chain runs the dom Vitest project, which `pnpm test` does not include', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts.test).not.toContain('--project dom');
    expect(read('CONTRIBUTING.md')).toContain('vitest run --project dom');
  });
});
