import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

describe('base:check without node_modules', () => {
  it('exits non-zero with an install message instead of tsx not found', () => {
    const dir = join(root, '.scratch', 'base-check-deps-fixture');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const cmd = String(pkg.scripts['base:check']).replace('tools/ci/base-check.sh', join(root, 'tools/ci/base-check.sh'));
    const r = spawnSync('sh', ['-c', cmd], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    rmSync(dir, { recursive: true, force: true });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('node_modules missing: run corepack pnpm install --frozen-lockfile');
  });

  it('wp-implementer states the install-first order', () => {
    const t = readFileSync(join(root, '.claude/agents/wp-implementer.md'), 'utf8');
    expect(t).toMatch(/Install first: if `node_modules` is missing, run `corepack pnpm install --frozen-lockfile` BEFORE/);
  });
});
