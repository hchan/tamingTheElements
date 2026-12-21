import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** Slugs (file names) that appear in more than one folder, sorted, with the folders that hold each. */
export function slugsInMoreThanOneFolder(lists: Record<string, string[]>): string[] {
  const seen = new Map<string, string[]>();
  for (const [folder, files] of Object.entries(lists)) {
    for (const f of new Set(files)) seen.set(f, [...(seen.get(f) ?? []), folder]);
  }
  return [...seen]
    .filter(([, folders]) => folders.length > 1)
    .map(([f, folders]) => `${f}: ${folders.join(', ')}`)
    .sort();
}

describe('an idea slug sits in only one ideas folder', () => {
  it('reports a slug present in two folders', () => {
    expect(slugsInMoreThanOneFolder({ brainstorm: ['a.md'], 'in-progress': ['a.md', 'b.md'], done: ['c.md'] })).toEqual([
      'a.md: brainstorm, in-progress',
    ]);
  });
  it('reports nothing for disjoint folders', () => {
    expect(slugsInMoreThanOneFolder({ brainstorm: ['a.md'], 'in-progress': ['b.md'], done: ['c.md'] })).toEqual([]);
  });
  it('live ideas/ folders have no duplicate slug', () => {
    const dir = resolve(__dirname, '../../ideas');
    const lists = Object.fromEntries(['brainstorm', 'in-progress', 'done'].map((f) => [f, ideaMdFiles(dir, f)]));
    expect(slugsInMoreThanOneFolder(lists)).toEqual([]);
  });
});
