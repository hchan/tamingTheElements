import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/pool-check';
import { ideaTemplate, isValidSlug, scaffoldIdea } from '../../tools/ci/pool-scaffold-idea';

const scratch = resolve(__dirname, '../../.scratch');
let top: string;
beforeEach(() => { mkdirSync(scratch, { recursive: true }); top = mkdtempSync(join(scratch, 'scaffold-')); });
afterEach(() => { rmSync(top, { recursive: true, force: true }); });

describe('pool-check --scaffold-idea', () => {
  it('template has status: idea front matter, an H1 and the three sections', () => {
    const t = ideaTemplate('  My  title ', '2026-11-30');
    expect(t.startsWith('---\nstatus: idea\npriority: low\nadded: 2026-11-30\n---\n')).toBe(true);
    expect([...t.matchAll(/^priority:[ \t]*(.*?)[ \t]*$/gm)].map((m) => m[1])).toEqual(['low']);
    expect(t).toContain('\n# My title\n');
    for (const h of ['## Problem', '## Proposed fix', '## Test']) expect(t).toContain(h);
  });

  it('a scaffolded idea has no bare TODO body line and carries the description', () => {
    const t = ideaTemplate('  Fix the  thing ', '2026-12-23');
    expect(t.split('\n').filter((l) => l.trim() === 'TODO')).toEqual([]);
    expect(t).toContain('## Problem\n\nFix the thing\n');
    expect(t).toContain('## Test\n\nBuilder fills this in');
  });

  it('writes ideas/brainstorm/<slug>.md and returns its path', () => {
    const r = scaffoldIdea(top, 'new-slug', 'A title', '2026-11-30');
    expect(r).toEqual({ ok: true, path: join(top, 'ideas/brainstorm/new-slug.md') });
    expect(readFileSync(join(top, 'ideas/brainstorm/new-slug.md'), 'utf8')).toBe(ideaTemplate('A title', '2026-11-30'));
  });

  it('never overwrites an existing file in any idea folder', () => {
    for (const d of ['brainstorm', 'in-progress', 'done']) {
      mkdirSync(join(top, 'ideas', d), { recursive: true });
      writeFileSync(join(top, 'ideas', d, `keep-${d}.md`), 'ORIGINAL');
      const r = scaffoldIdea(top, `keep-${d}`, 'T', '2026-11-30');
      expect(r.ok).toBe(false);
      expect(readFileSync(join(top, 'ideas', d, `keep-${d}.md`), 'utf8')).toBe('ORIGINAL');
    }
    expect(existsSync(join(top, 'ideas/brainstorm/keep-done.md'))).toBe(false);
  });

  it('refuses invalid slugs and empty titles without writing', () => {
    for (const bad of ['', '..', '.', 'a/b', '../x', 'a b']) {
      expect(isValidSlug(bad), bad).toBe(false);
      expect(scaffoldIdea(top, bad, 'T', '2026-11-30').ok).toBe(false);
    }
    expect(scaffoldIdea(top, 'ok-slug', '   ', '2026-11-30').ok).toBe(false);
    expect(existsSync(join(top, 'ideas'))).toBe(false);
  });

  it('parseArgs takes the title after --scaffold-idea and rejects a missing one', () => {
    expect(parseArgs(['s', '--claim', '--scaffold-idea', 'One line'])?.scaffold).toBe('One line');
    expect(parseArgs(['s', '--claim'])?.scaffold).toBeUndefined();
    expect(parseArgs(['s', '--claim', '--scaffold-idea'])).toBeUndefined();
    expect(parseArgs(['s', '--scaffold-idea', '--claim'])).toBeUndefined();
    expect(parseArgs(['../..', '--claim'])).toBeUndefined();
  });
});
