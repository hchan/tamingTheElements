import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/README.md');
const links = [...doc.matchAll(/\]\(([^)#]+?)(?:#[^)]*)?\)/g)].map((m) => m[1] as string);

describe('docs/README.md index claims', () => {
  it('every link target in the index exists', () => {
    expect(links.length).toBeGreaterThan(30);
    for (const l of links) {
      expect(existsSync(`docs/${l}`), l).toBe(true);
    }
  });

  it('every top-level docs/*.md file is listed in the index', () => {
    const files = readdirSync('docs').filter((f) => f.endsWith('.md') && f !== 'README.md');
    for (const f of files) {
      expect(links, f).toContain(f);
    }
  });

  it('every docs/legacy/*.md file is listed in the index', () => {
    for (const f of readdirSync('docs/legacy').filter((n) => n.endsWith('.md'))) {
      expect(links, f).toContain(`legacy/${f}`);
    }
  });

  it('pnpm docs:gen named for GAME-DESIGN exists and the top-level files it points at exist', () => {
    expect(doc).toContain('`pnpm docs:gen`');
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['docs:gen']).toBeDefined();
    for (const f of ['README.md', 'CONTRIBUTING.md', 'CLAUDE.md']) {
      expect(doc, f).toContain(`(../${f})`);
      expect(existsSync(f), f).toBe(true);
    }
  });

  it('the index rows carry no duplicate doc entries', () => {
    const rows = links.filter((l) => l.endsWith('.md'));
    expect(new Set(rows).size).toBe(rows.length);
  });
});
