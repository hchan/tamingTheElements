import { afterEach, describe, expect, it, vi } from 'vitest';

async function workers(env: string | undefined): Promise<unknown> {
  vi.resetModules();
  if (env === undefined) vi.stubEnv('VITEST_MAX_WORKERS', '');
  else vi.stubEnv('VITEST_MAX_WORKERS', env);
  const mod = (await import('../../vitest.config.ts')) as { default: { test?: { maxWorkers?: unknown } } };
  return mod.default.test?.maxWorkers;
}

describe('vitest worker cap', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('defaults to 4 without VITEST_MAX_WORKERS', async () => {
    expect(await workers(undefined)).toBe(4);
  });
  it('uses VITEST_MAX_WORKERS when set', async () => {
    expect(await workers('2')).toBe(2);
  });
  it('ignores a non-numeric value', async () => {
    expect(await workers('abc')).toBe(4);
  });
});
