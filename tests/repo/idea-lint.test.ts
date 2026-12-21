import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { lintIdea } from '../../tools/ci/idea-lint';

const fm = (status: string, extra = 'added: 2026-12-20\npriority: low\n') => `---\nstatus: ${status}\n${extra}---\n# x\n`;
const root = resolve(__dirname, '../..');
const run = (...files: string[]) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/idea-lint.ts', ...files], { cwd: root, encoding: 'utf8', timeout: 60000 });
const scratch = join(root, '.scratch');
mkdirSync(scratch, { recursive: true });
const dir = mkdtempSync(join(scratch, 'idea-lint-'));
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

describe('idea:lint', () => {
  it('accepts valid files', () => {
    expect(lintIdea('brainstorm', fm('idea'))).toEqual([]);
    expect(lintIdea('epics', fm('epic'))).toEqual([]);
  });
  it('flags status brainstorm, missing priority, done in brainstorm, bad priority, missing added', () => {
    expect(lintIdea('brainstorm', fm('brainstorm')).join()).toMatch(/not one of/);
    expect(lintIdea('brainstorm', fm('idea', 'added: 2026-12-20\n')).join()).toMatch(/missing priority/);
    expect(lintIdea('brainstorm', fm('done')).join()).toMatch(/does not match folder/);
    expect(lintIdea('brainstorm', fm('idea', 'added: 2026-12-20\npriority: urgent\n')).join()).toMatch(/invalid priority/);
    expect(lintIdea('done', fm('done', 'priority: low\n')).join()).toMatch(/missing added/);
  });
  it('CLI exits 1 with file: reason on bad fixtures and 0 on a valid one', () => {
    mkdirSync(join(dir, 'brainstorm'));
    const w = (n: string, t: string) => { const p = join(dir, 'brainstorm', n); writeFileSync(p, t); return p; };
    const bad = [w('a.md', fm('brainstorm')), w('b.md', fm('idea', 'added: 2026-12-20\n')), w('c.md', fm('done'))];
    const ok = w('d.md', fm('idea'));
    for (const b of bad) {
      const r = run(b);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(`${b}: `);
    }
    expect(run(ok).status).toBe(0);
  });
  it('passes on the whole ideas tree', () => {
    const r = run();
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });
});

describe('idea-lint CLI flags', () => {
  it('rejects an unknown flag with exit 2 instead of linting every idea', () => {
    const r = run('--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag --bogus');
  });
});
