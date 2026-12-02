import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every backticked `*.ts` inside a `[fact: ...]` tag in docs/*.md must name a git-tracked file
// (by full path or basename), so a renamed or deleted source file cannot leave a stale citation.
const root = join(import.meta.dirname, '..', '..');
const tracked = execFileSync('git', ['ls-files', '*.ts'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
const baseNames = new Set(tracked.map((p) => p.slice(p.lastIndexOf('/') + 1)));
const paths = new Set(tracked);

describe('docs fact citations name real files', () => {
  it('every `*.ts` inside [fact: ...] exists', () => {
    const bad: string[] = [];
    for (const f of readdirSync(join(root, 'docs')).filter((n) => n.endsWith('.md'))) {
      const lines = readFileSync(join(root, 'docs', f), 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const tag of line.matchAll(/\[fact:([^\]]*)\]/g)) {
          for (const m of (tag[1] ?? '').matchAll(/`([^`\s]+\.ts)`/g)) {
            const file = m[1] as string;
            if (!paths.has(file) && !baseNames.has(file))
              bad.push(`docs/${f}:${String(i + 1)} ${file}`);
          }
        }
      });
    }
    expect(bad).toEqual([]);
  });
});
