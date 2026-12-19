import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** Docs cite a file plus a symbol, never `file.ts:N`: line numbers drift on the next edit. */
const CITE = /\.(?:ts|tsx|css|mjs):\d+/;
const DOCS = join(ROOT, 'docs');
/** docs/legacy cites retired legacy code, whose lines no longer move. */
const SKIP_DIR = join(DOCS, 'legacy');

function markdownFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return p === SKIP_DIR ? [] : markdownFiles(p);
    return e.name.endsWith('.md') ? [p] : [];
  });
}

/** Line number and excerpt of each cite outside code fences. */
function findLineCites(text: string): string[] {
  const hits: string[] = [];
  let fenced = false;
  text.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    else if (!fenced && CITE.test(line)) hits.push(`${String(i + 1)}: ${line.trim().slice(0, 100)}`);
  });
  return hits;
}

describe('docs line-number cites', () => {
  it('flags a planted cite and ignores code fences', () => {
    expect(findLineCites('see `a/b.ts:42` here')).toHaveLength(1);
    expect(findLineCites('```\na.ts:42\n```\nok')).toHaveLength(0);
  });

  it('no doc outside docs/legacy cites file.ts:N', () => {
    const bad = markdownFiles(DOCS).flatMap((f) =>
      findLineCites(readFileSync(f, 'utf8')).map((h) => `${relative(ROOT, f)}:${h}`),
    );
    expect(bad, 'cite a file plus a symbol instead of a line number').toEqual([]);
  });
});
