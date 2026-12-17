import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

/** Open-work markers belong in ideas/, not in docs: a `TODO (` line or a bare uppercase PENDING goes stale. docs/legacy/ is history and is skipped. */
const MARKER_RE = /^TODO \(|\bPENDING\b/;

describe('docs open-work markers', () => {
  it('no docs/*.md (outside docs/legacy/) has a line starting `TODO (` or containing a bare PENDING', () => {
    const legacy = join(root, 'docs', 'legacy') + '/';
    const hits: string[] = [];
    for (const file of walkFiles(join(root, 'docs'), '.md')) {
      if (file.startsWith(legacy)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (MARKER_RE.test(line)) hits.push(`${file.slice(root.length + 1)}:${String(i + 1)}`);
        });
    }
    expect(hits).toEqual([]);
  });
});
