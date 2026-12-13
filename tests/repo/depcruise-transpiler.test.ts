import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

describe('.dependency-cruiser.cjs transpiler setup', () => {
  const config = require('../../.dependency-cruiser.cjs') as { options: Record<string, unknown> };

  it('parses with swc and does not need the tsc API (typescript >= 7 has none)', () => {
    expect(config.options.parser).toBe('swc');
    expect(config.options.tsPreCompilationDeps).toBeUndefined();
  });

  it('prints no missing-tsc-transpiler warning', () => {
    const run = spawnSync(
      process.execPath,
      ['node_modules/dependency-cruiser/bin/dependency-cruiser.mjs', 'src/core/rng', '--config', '.dependency-cruiser.cjs'],
      { encoding: 'utf8', timeout: 120_000 },
    );
    expect(run.stdout + run.stderr).not.toContain('missing-tsc-transpiler');
    expect(run.status).toBe(0);
  });
});
