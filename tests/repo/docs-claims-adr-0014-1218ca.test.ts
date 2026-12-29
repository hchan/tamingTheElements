import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';
import { existsInRepo } from './helpers/repo-files';

const adr = readFileSync(join(ROOT, 'docs/adr/0014-legacy-as-parity-oracle.md'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };

describe('ADR-0014 legacy as parity oracle', () => {
  it('is accepted and names the tag legacy-crafty-1.0 that the archive doc also names', () => {
    expect(adr).toMatch(/^Status: accepted$/m);
    expect(adr).toContain('`legacy-crafty-1.0`');
    expect(readFileSync(join(ROOT, 'docs/legacy/ARCHIVE.md'), 'utf8')).toContain('legacy-crafty-1.0');
  });

  it('links the archive doc, which exists', () => {
    expect(adr).toContain('[legacy/ARCHIVE.md](../legacy/ARCHIVE.md)');
    expect(existsSync(join(ROOT, 'docs/legacy/ARCHIVE.md'))).toBe(true);
  });

  it('says war/ was deleted from the tree, and it is', () => {
    expect(adr).toMatch(/`war\/` was deleted from the tree/);
    expect(existsInRepo(ROOT, 'war')).toBe(false);
  });

  it('restores the oracle with pnpm oracle:restore, wired to tools/oracle/restore.ts', () => {
    expect(adr).toContain('`pnpm oracle:restore`');
    expect(pkg.scripts['oracle:restore']).toBe('tsx tools/oracle/restore.ts');
    expect(existsSync(join(ROOT, 'tools/oracle/restore.ts'))).toBe(true);
  });

  it('keeps the recorded legacy evidence in the tree (fixtures and the oracle test project)', () => {
    expect(existsSync(join(ROOT, 'tests/fixtures/legacy'))).toBe(true);
    expect(existsSync(join(ROOT, 'tests/oracle'))).toBe(true);
    expect(pkg.scripts['test:oracle']).toBe('vitest run --project oracle');
  });
});
