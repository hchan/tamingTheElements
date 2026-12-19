import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const doc = read('docs/SECURITY-GATES.md');
const config = read('vitest.config.ts');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

const escape = (s: string): string => s.replace(/[*/]/g, '\\$&');

describe('docs/SECURITY-GATES.md matches the repo', () => {
  it('lists every coverage floor from vitest.config.ts', () => {
    const re = /'(src\/[a-z]+\/\*\*)':\s*\{\s*lines:\s*(\d+),\s*functions:\s*(\d+),\s*branches:\s*(\d+),\s*statements:\s*(\d+)/g;
    const floors = [...config.matchAll(re)].map((m) => m.slice(1));
    expect(floors.length).toBeGreaterThanOrEqual(3);
    const policy = doc.slice(doc.indexOf('## Coverage policy'));
    for (const [glob = '', lines = '', functions = '', branches = '', statements = ''] of floors) {
      const g = escape(glob);
      expect(doc, glob).toContain(`\`${glob}\``);
      expect(policy, `${glob} lines`).toMatch(new RegExp(`${g}\`[^\\n]*?lines ${lines}\\b`));
      expect(policy, `${glob} functions`).toMatch(new RegExp(`${g}\`[^\\n]*?functions ${functions}\\b`));
      expect(policy, `${glob} branches`).toMatch(new RegExp(`${g}\`[^\\n]*?branches ${branches}\\b`));
      expect(policy, `${glob} statements`).toMatch(new RegExp(`${g}\`[^\\n]*?statements ${statements}\\b`));
    }
  });

  it('names existing workflow files', () => {
    const names = [...doc.matchAll(/`([a-z-]+\.yml)`/g)].map((m) => m[1] ?? '');
    for (const n of ['codeql.yml', 'secrets.yml', 'osv.yml', 'ci.yml', 'sbom.yml']) expect(names).toContain(n);
    for (const n of new Set(names)) expect(existsSync(join(ROOT, '.github/workflows', n)), n).toBe(true);
  });

  it('pins the gitleaks version used by secrets.yml', () => {
    const v = /GITLEAKS_VERSION:\s*([\d.]+)/.exec(read('.github/workflows/secrets.yml'))?.[1] ?? '';
    expect(v).toBe('8.30.1');
    expect(doc).toContain(`gitleaks ${v}`);
  });

  it('cites package scripts that exist', () => {
    for (const s of ['sbom', 'test:coverage']) {
      expect(doc).toContain(`pnpm ${s}`);
      expect(pkg.scripts[s], s).toBeTruthy();
    }
  });
});
