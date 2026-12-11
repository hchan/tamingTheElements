import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every docs/*.md must be reachable: mentioned by file name from README.md, REPO-MAP, CHANGELOG.md or another docs/*.md. */
import { repoRoot as root } from './helpers/repo-root';
const docsDir = resolve(root, 'docs');
const docs = readdirSync(docsDir).filter((f) => f.endsWith('.md'));
const read = (p: string): string => readFileSync(p, 'utf8');

describe('docs/ orphans', () => {
  it.each(docs)('docs/%s is referenced from somewhere else', (f) => {
    const sources = [
      resolve(root, 'README.md'),
      resolve(root, 'CHANGELOG.md'),
      ...docs.filter((d) => d !== f).map((d) => resolve(docsDir, d)),
    ];
    const hit = sources.some((p) => read(p).includes(f));
    expect(hit, `${f} is not linked from README.md, CHANGELOG.md or another doc`).toBe(true);
  });
});
