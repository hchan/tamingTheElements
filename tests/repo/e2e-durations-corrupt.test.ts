import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const dir = resolve('.scratch/e2e-durations-corrupt-test');
const results = resolve(dir, 'run/results.json');
const out = resolve(dir, 'durations.json');
const CORRUPT = '{"specs": {"a.spec.ts": {"sec": 1, "tests": 1, "upperBound": tru';

const run = (...extra: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-durations.ts', '--from', results, '--sha', 'abc', ...extra], {
    encoding: 'utf8',
    timeout: 180_000,
    env: { ...process.env, TTE_DURATIONS_PATH: out },
  });

describe('e2e-durations unreadable file', () => {
  beforeAll(() => {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(resolve(dir, 'run'), { recursive: true });
    writeFileSync(
      results,
      JSON.stringify({
        config: { rootDir: '/x/tests/e2e' },
        suites: [{ title: 'a.spec.ts', specs: [{ title: 't', file: 'a.spec.ts', tests: [{ results: [{ duration: 1000 }] }] }] }],
      }),
    );
  });

  it('refuses --write over a corrupt file, names it on stderr and keeps the bytes', () => {
    writeFileSync(out, CORRUPT);
    const r = run('--write');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(out);
    expect(r.stderr).toMatch(/cannot read/);
    expect(readFileSync(out, 'utf8')).toBe(CORRUPT);
  });

  it('--write --force overwrites the corrupt file', () => {
    writeFileSync(out, CORRUPT);
    const r = run('--write', '--force');
    expect(r.status).toBe(0);
    expect(r.stderr).toContain(out);
    const written = JSON.parse(readFileSync(out, 'utf8')) as { specs: Record<string, { sec: number }> };
    expect(written.specs['a.spec.ts']?.sec).toBe(1);
  });

  it('stays quiet for a missing file and --write creates it', () => {
    rmSync(out, { force: true });
    const r = run('--write');
    expect(r.status).toBe(0);
    expect(r.stderr).toBe('');
    expect(existsSync(out)).toBe(true);
  });
});
