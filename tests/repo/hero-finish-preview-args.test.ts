import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const TSX = join(ROOT, 'node_modules/.bin/tsx');
const TOOL = join(ROOT, 'tools/assets/hero-finish-preview.ts');
const CWD = join(ROOT, '.scratch/hero-finish-preview-args-test');

function run(args: string[]) {
  rmSync(CWD, { recursive: true, force: true });
  mkdirSync(CWD, { recursive: true });
  const r = spawnSync(TSX, [TOOL, ...args], { cwd: CWD, encoding: 'utf8', timeout: 180_000 });
  return { r, left: readdirSync(CWD) };
}

describe('hero-finish-preview argument guard', () => {
  afterAll(() => {
    rmSync(CWD, { recursive: true, force: true });
  });

  it.each([['--help'], ['--foo'], ['a', 'b']])('rejects %j with usage, exit 2, writes nothing', (...args) => {
    const { r, left } = run(args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage: tsx tools/assets/hero-finish-preview.ts [outDir]');
    expect(left).toEqual([]);
  });

  it('reports a missing manifest in one line without writing', () => {
    const { r, left } = run([]);
    expect(r.status).toBe(1);
    expect(r.stderr.trim().split('\n')).toHaveLength(1);
    expect(r.stderr).toContain('sheets.generated.json not found');
    expect(existsSync(join(CWD, '.scratch'))).toBe(false);
    expect(left).toEqual([]);
  });
});
