import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

/** Merge unions once piled 50 copies of one line into an idea file; no non-table, non-fenced line over 60 chars may appear 3+ times. */
const root = resolve(import.meta.dirname, '../../ideas');

function repeatedLines(text: string): string[] {
  const counts = new Map<string, number>();
  let fenced = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('```') || line.startsWith('~~~')) {
      fenced = !fenced;
      continue;
    }
    if (fenced || line.length <= 60 || line.startsWith('|')) continue;
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= 3).map(([l]) => l);
}

function mdFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? mdFiles(resolve(dir, e.name)) : e.name.endsWith('.md') ? [resolve(dir, e.name)] : [],
  );
}

it('flags a long line repeated 3 times, ignores 2 copies, short lines and table rows', () => {
  const long = 'x'.repeat(61);
  expect(repeatedLines([long, long, long].join('\n'))).toEqual([long]);
  expect(repeatedLines([long, long].join('\n'))).toEqual([]);
  expect(repeatedLines(['short', 'short', 'short'].join('\n'))).toEqual([]);
  const row = '| ' + long + ' |';
  expect(repeatedLines([row, row, row].join('\n'))).toEqual([]);
});

it('ignores copies of a long line inside a code fence', () => {
  const long = 'x'.repeat(61);
  expect(repeatedLines(['```', long, long, long, '```'].join('\n'))).toEqual([]);
  expect(repeatedLines(['```', 'a', '```', long, long, long].join('\n'))).toEqual([long]);
});

it('no idea file repeats a non-table line over 60 chars 3 or more times', () => {
  const files = mdFiles(root);
  // Guard: an empty scan (moved path) must not pass.
  expect(files.length).toBeGreaterThan(0);
  const bad = files
    .map((f) => ({ f, n: repeatedLines(readFileSync(f, 'utf8')).length }))
    .filter((x) => x.n > 0)
    .map((x) => x.f.slice(root.length + 1) + ' (' + String(x.n) + ' repeated lines)');
  expect(bad, 'dedupe these idea files: ' + bad.join(', ')).toEqual([]);
});
