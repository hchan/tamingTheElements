import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const helper = join(root, 'tools/ci/ensure-deps.sh');

function fixture(name: string): string {
  const dir = join(root, '.scratch', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{}');
  return dir;
}

describe('ensure-deps.sh (builder-worktree-no-node-modules-1221)', () => {
  it('runs the install when node_modules/.bin/tsx is missing, then succeeds', () => {
    const dir = fixture('ensure-deps-install');
    const install = 'mkdir -p node_modules/.bin && : > node_modules/.bin/tsx && chmod +x node_modules/.bin/tsx';
    const r = spawnSync('sh', [helper], { cwd: dir, encoding: 'utf8', timeout: 20_000, env: { ...process.env, TTE_ENSURE_DEPS_INSTALL: install } });
    rmSync(dir, { recursive: true, force: true });
    expect(r.status).toBe(0);
    expect(r.stderr).toContain('installing offline');
  });

  it('exits 1 with a one-line message when the install fails', () => {
    const dir = fixture('ensure-deps-fail');
    const r = spawnSync('sh', [helper], { cwd: dir, encoding: 'utf8', timeout: 20_000, env: { ...process.env, TTE_ENSURE_DEPS_INSTALL: 'false' } });
    rmSync(dir, { recursive: true, force: true });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('node_modules missing: run corepack pnpm install --frozen-lockfile (offline install failed)');
  });

  it('does nothing when tsx is already present', () => {
    const dir = fixture('ensure-deps-present');
    mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true });
    writeFileSync(join(dir, 'node_modules/.bin/tsx'), '');
    chmodSync(join(dir, 'node_modules/.bin/tsx'), 0o755);
    const r = spawnSync('sh', [helper], { cwd: dir, encoding: 'utf8', timeout: 20_000, env: { ...process.env, TTE_ENSURE_DEPS_INSTALL: 'false' } });
    rmSync(dir, { recursive: true, force: true });
    expect(r.status).toBe(0);
  });

  it('pool:check, check:builder and base:check call it first', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['pool:check']).toMatch(/^sh tools\/ci\/ensure-deps\.sh && /);
    expect(pkg.scripts['check:builder']).toMatch(/^sh tools\/ci\/ensure-deps\.sh && /);
    expect(readFileSync(join(root, 'tools/ci/base-check.sh'), 'utf8')).toContain('ensure-deps.sh');
  });
});
