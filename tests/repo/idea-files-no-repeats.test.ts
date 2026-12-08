import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaFolders, ideaMdFiles } from './ideas-folders';

/** Union merges of idea files can duplicate edited lines; a long line repeated this often is a merge artefact. */
const MIN_LEN = 61;
const MIN_REPEATS = 3;

/** Trimmed lines longer than 60 chars (not table rows, not inside code fences) that occur 3+ times. */
export function findRepeats(text: string): string[] {
  const counts = new Map<string, number>();
  let fenced = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('```') || line.startsWith('~~~')) {
      fenced = !fenced;
      continue;
    }
    if (fenced || line.length < MIN_LEN || line.startsWith('|')) continue;
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= MIN_REPEATS).map(([l]) => l);
}

describe('idea files do not repeat long lines', () => {
  const long = 'This is a rather long line that is certainly longer than sixty characters in total.';
  it('flags a line repeated 3 times, not 2', () => {
    expect(findRepeats([long, 'x', long, long].join('\n'))).toEqual([long]);
    expect(findRepeats([long, 'x', long].join('\n'))).toEqual([]);
  });
  it('ignores table rows and fenced code', () => {
    const row = `| ${long} |`;
    expect(findRepeats([row, row, row].join('\n'))).toEqual([]);
    expect(findRepeats(['```', long, long, long, '```'].join('\n'))).toEqual([]);
  });
  it('no file under ideas/ repeats a long line 3+ times', () => {
    const dir = resolve(import.meta.dirname, '../../ideas');
    const offenders: string[] = [];
    for (const folder of ideaFolders(dir)) {
      for (const f of ideaMdFiles(dir, folder)) {
        const reps = findRepeats(readFileSync(resolve(dir, folder, f), 'utf8'));
        if (reps.length > 0) offenders.push(`${folder}/${f}: ${reps[0] ?? ""}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
