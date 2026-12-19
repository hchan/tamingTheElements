import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const docs = ['docs/BRANCHING.md', 'docs/OPTIMISTIC-CI.md', 'docs/REPO-MAP.md'] as const;

function uniq(re: RegExp, text: string, group = 1): string[] {
  return [...new Set([...text.matchAll(re)].map((m) => m[group] as string))].sort();
}

describe('docs claims batch 23 (BRANCHING, OPTIMISTIC-CI, REPO-MAP)', () => {
  it('every `pnpm <script>` named in BRANCHING and OPTIMISTIC-CI exists in package.json', () => {
    for (const d of ['docs/BRANCHING.md', 'docs/OPTIMISTIC-CI.md']) {
      const names = uniq(/pnpm ([a-z][a-z0-9]*(?::[a-z0-9-]+)+)/g, read(d));
      for (const n of names) expect(pkg.scripts[n], `${d}: pnpm ${n}`).toBeDefined();
    }
  });

  it('BRANCHING per-merge check pnpm gate:fast resolves to gate-fast-entry.ts', () => {
    expect(read('docs/BRANCHING.md')).toContain('`pnpm gate:fast`');
    expect(pkg.scripts['gate:fast']).toContain('tools/ci/gate-fast-entry.ts');
    expect(existsSync(join(root, 'tools/ci/gate-fast-entry.ts'))).toBe(true);
  });

  it('every tools/ path cited in BRANCHING and OPTIMISTIC-CI exists', () => {
    for (const d of ['docs/BRANCHING.md', 'docs/OPTIMISTIC-CI.md']) {
      const paths = uniq(/`(tools\/[A-Za-z0-9_./-]+\.(?:ts|sh|json|py|mjs))`/g, read(d));
      for (const p of paths) expect(existsSync(join(root, p)), `${d}: ${p}`).toBe(true);
    }
  });

  it('every .claude/ path cited in BRANCHING and OPTIMISTIC-CI exists (gitignored switch files excepted)', () => {
    const ignored = /\.(on|target)$|\*/;
    for (const d of ['docs/BRANCHING.md', 'docs/OPTIMISTIC-CI.md']) {
      const paths = uniq(/`(\.claude\/[A-Za-z0-9_./-]+\.(?:md|ts|sh|json))`/g, read(d)).filter((p) => !ignored.test(p));
      for (const p of paths) expect(existsSync(join(root, p)), `${d}: ${p}`).toBe(true);
    }
  });

  it('relative markdown links in the three docs resolve to existing files', () => {
    for (const d of docs) {
      const links = uniq(/\]\(((?!https?:|#|mailto:)[^)#\s]+)(?:#[^)]*)?\)/g, read(d));
      for (const l of links) expect(existsSync(join(root, dirname(d), l)), `${d}: ${l}`).toBe(true);
    }
  });

  it('OPTIMISTIC-CI#cadence cited from CLAUDE.md exists as a heading', () => {
    expect(read('CLAUDE.md')).toContain('docs/OPTIMISTIC-CI.md#cadence');
    expect(read('docs/OPTIMISTIC-CI.md')).toMatch(/^#{1,4} .*\bcadence\b/im);
  });

  it('BRANCHING merge subject convention matches CLAUDE.md', () => {
    expect(read('docs/BRANCHING.md')).toMatch(/Merge <[^>]+> \(<WP id>\)/);
    expect(read('CLAUDE.md')).toContain('`Merge <what> (<WP id>)`');
  });

  it('BRANCHING says history is never rewritten and CLAUDE.md agrees', () => {
    expect(read('docs/BRANCHING.md')).toContain('History is never rewritten');
    expect(read('CLAUDE.md')).toContain('never rewrite history');
  });

  it('BRANCHING names dispatchPages and it is exported from nightly-push.ts', () => {
    expect(read('docs/BRANCHING.md')).toContain('dispatchPages');
    expect(read('tools/ci/nightly-push.ts')).toMatch(/export (async )?function dispatchPages/);
  });

  it('REPO-MAP has the three top-level sections', () => {
    const t = read('docs/REPO-MAP.md');
    for (const h of ['## Top level', '## New code (`src/` and `tests/`)', '## Where do I put X']) {
      expect(t).toContain(h);
    }
  });

  it('REPO-MAP first line is the title and the doc is non-trivial', () => {
    const t = read('docs/REPO-MAP.md');
    expect(t.startsWith('# Repo map')).toBe(true);
    expect(t.split('\n').length).toBeGreaterThan(100);
  });

  it('OPTIMISTIC-CI cites the nightly push slot times', () => {
    const t = read('docs/OPTIMISTIC-CI.md');
    for (const s of ['23:00', '02:00', '05:00']) expect(t).toContain(s);
  });
});
