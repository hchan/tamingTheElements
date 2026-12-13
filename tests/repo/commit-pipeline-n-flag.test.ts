import { describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { gitInit } from './helpers/git-fixture';
import { main } from '../../tools/ci/commit-pipeline';
import { parseWant } from '../../tools/ci/pool-queue-depth';

describe('commit-pipeline --n=', () => {
  it('honours --n=2 and --n=0 (usage, exit 2) the same as the spaced form', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'cp-n-'));
    gitInit(dir);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      expect(main(['--n=0'], dir)).toBe(2);
      expect(String(err.mock.calls.at(-1)?.[0])).toContain('usage');
      expect(main(['--n', '0'], dir)).toBe(2);
      err.mockClear();
      expect(main(['--n=2'], dir)).not.toBe(2);
      expect(err.mock.calls.map((c) => String(c[0])).join('')).not.toContain('usage');
    } finally { err.mockRestore(); out.mockRestore(); }
  });
});

describe('commit-pipeline --n strict integer', () => {
  it.each(['1e1', '0x10', ' 5', '+5', '5.0', ''])('rejects %j with usage, exit 2; --n 3 works', (bad) => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'cp-n-'));
    gitInit(dir);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      expect(main(['--n', bad], dir)).toBe(2);
      expect(String(err.mock.calls.at(-1)?.[0])).toContain('usage');
      err.mockClear();
      expect(main(['--n', '3'], dir)).not.toBe(2);
      expect(err.mock.calls.map((c) => String(c[0])).join('')).not.toContain('usage');
    } finally { err.mockRestore(); out.mockRestore(); }
  });
});

describe('pool-queue-depth --want', () => {
  it('parseWant rejects non-integers and accepts non-negative ones', () => {
    for (const bad of ['abc', '-1', '1.5', '']) expect(parseWant(['--want', bad])).toBeNull();
    expect(parseWant(['--want'])).toBeNull();
    expect(parseWant(['--want', '0'])).toBe(0);
    expect(parseWant(['--want=3'])).toBe(3);
    expect(parseWant([])).toBe(0);
  });
  it('the CLI exits 2 on a bad want and never prints null', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/pool-queue-depth.ts', '--want', 'abc'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
    expect(r.stdout).not.toContain('null');
    expect(r.stderr).toContain('usage');
    const ok = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/pool-queue-depth.ts', '--want', '3'], { encoding: 'utf8', timeout: 120_000 });
    expect(ok.status).toBe(0);
    expect(ok.stdout).not.toContain('null');
  });
});
