import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const known = read('docs/legacy/KNOWN-BUGS.md');
const archive = read('docs/legacy/ARCHIVE.md');
const ideasReadme = read('ideas/README.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

const knownRows = known.split('\n').filter((l) => /^\| `[a-z0-9-]+` \|/.test(l));
const isDir = (p: string): boolean => existsSync(join(root, p)) && statSync(join(root, p)).isDirectory();

describe('docs claims batch 25: legacy docs and ideas README', () => {
  it('KNOWN-BUGS has a table of unique slug rows', () => {
    expect(knownRows.length).toBeGreaterThanOrEqual(15);
    const slugs = knownRows.map((r) => /^\| `([^`]+)`/.exec(r)?.[1]);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('every test file path named in KNOWN-BUGS exists', () => {
    const paths = new Set<string>();
    for (const m of known.matchAll(/`((?:tests|src)\/[A-Za-z0-9_./-]+\.test\.ts)`/g)) paths.add(m[1] as string);
    expect(paths.size).toBeGreaterThan(5);
    for (const p of paths) expect(existsSync(join(root, p)), p).toBe(true);
  });

  it('rows that cite it.fails point at a file that contains it.fails', () => {
    for (const row of knownRows.filter((r) => r.includes('`it.fails`'))) {
      const files = [...row.matchAll(/`(src\/[A-Za-z0-9_./-]+\.test\.ts)`/g)].map((m) => m[1] as string);
      expect(files.length, row.slice(0, 40)).toBeGreaterThan(0);
      expect(
        files.some((f) => read(f).includes('it.fails')),
        row.slice(0, 40),
      ).toBe(true);
    }
  });

  it('rows that cite a known-bug marker comment have that marker in the cited file', () => {
    for (const row of knownRows) {
      const m = /\/\/ KNOWN-BUG:([a-z0-9-]+)/.exec(row);
      const slug = m?.[1];
      if (!slug) continue;
      const files = [...row.matchAll(/`(src\/[A-Za-z0-9_./-]+\.test\.ts)`/g)].map((x) => x[1] as string);
      expect(
        files.some((f) => read(f).includes(`KNOWN-BUG:${slug}`)),
        slug,
      ).toBe(true);
    }
  });

  it('KNOWN-BUGS links to the policy ADR which exists', () => {
    expect(known).toContain('ADR-0015');
    expect(existsSync(join(root, 'docs/adr/0015-known-legacy-bugs-policy.md'))).toBe(true);
  });

  it('ARCHIVE names the tag and the oracle scripts exist in package.json', () => {
    expect(archive).toContain('legacy-crafty-1.0');
    for (const s of ['oracle:restore', 'test:oracle', 'assets:build']) {
      expect(archive, s).toContain(`pnpm ${s}`);
      expect(pkg.scripts[s], s).toBeTruthy();
    }
  });

  it('oracle restore tool exists and excludes the credentials file', () => {
    expect(archive).toContain('tools/oracle/restore.ts');
    expect(read('tools/oracle/restore.ts')).toContain('user.properties');
    expect(archive).toContain('TTE_ORACLE_DIR');
  });

  it('ARCHIVE evidence paths exist', () => {
    expect(isDir('tests/fixtures/legacy')).toBe(true);
    expect(isDir('src/testing/legacy')).toBe(true);
    expect(existsSync(join(root, 'tests/legacy/fixtures.test.ts'))).toBe(true);
    expect(existsSync(join(root, 'tools/assets/extract-legacy-manifest.ts'))).toBe(true);
  });

  it('ARCHIVE accepted differences U14 and U15 are rows in PARITY.md', () => {
    const parity = read('docs/PARITY.md');
    expect(archive).toMatch(/U14[\s\S]*U15/);
    expect(parity).toMatch(/\bU14\b/);
    expect(parity).toMatch(/\bU15\b/);
  });

  it('ideas README folders exist as directories', () => {
    for (const f of ['epics', 'brainstorm', 'in-progress', 'done']) {
      expect(ideasReadme, f).toContain(`\`${f}/\``);
      expect(isDir(`ideas/${f}`), f).toBe(true);
    }
  });

  it('every epic linked from the ideas README exists', () => {
    const links = [...ideasReadme.matchAll(/\]\((epics\/[a-z0-9-]+\.md)\)/g)].map((m) => m[1] as string);
    expect(links.length).toBeGreaterThanOrEqual(20);
    for (const l of links) expect(existsSync(join(root, 'ideas', l)), l).toBe(true);
  });

  it('ideas README names the idea:move script and its checking tests', () => {
    expect(pkg.scripts['idea:move']).toBeTruthy();
    for (const t of ['ideas-queue.test.ts', 'ideas-priority.test.ts']) {
      expect(ideasReadme, t).toContain(t);
      expect(existsSync(join(root, 'tests/repo', t)), t).toBe(true);
    }
  });
});
