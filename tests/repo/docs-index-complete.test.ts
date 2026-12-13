import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every docs/*.md except README.md must have a `](NAME.md)` link in the docs/README.md index. */
import { repoRoot as root } from './helpers/repo-root';
const docsDir = resolve(root, 'docs');
const docs = readdirSync(docsDir).filter((f) => f.endsWith('.md') && f !== 'README.md');
const index = readFileSync(resolve(docsDir, 'README.md'), 'utf8');

describe('docs/README.md index', () => {
  it.each(docs)('docs/%s has an index row', (f) => {
    expect(index.includes(`](${f})`), `${f} has no link in docs/README.md`).toBe(true);
  });
});
