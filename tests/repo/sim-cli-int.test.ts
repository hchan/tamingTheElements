import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error .mts helper outside src
import { parseIntArg } from '../../tools/sim/cli-int.mts';

const fail = (m: string): never => { throw new Error(m); };
const p = (raw: string | undefined, o: { min: number; max?: number; fallback?: number } = { min: 1, max: 5, fallback: 3 }): number =>
  parseIntArg(raw, 'aiLevel', { ...o, fail });

describe('parseIntArg', () => {
  it('accepts plain digits in range and the fallback', () => {
    expect(p('4')).toBe(4);
    expect(p('1')).toBe(1);
    expect(p(undefined)).toBe(3);
  });
  it.each(['abc', '1e2', ' 5', '2.5', '0x2', '', '-1', '+2', '0', '6', '5 '])('rejects %j', (raw) => {
    expect(() => p(raw)).toThrow(/^aiLevel: expected an integer in \[1,5\], got /);
  });
  it('requires a value when there is no fallback', () => {
    expect(() => p(undefined, { min: 2, max: 3 })).toThrow(/\[2,3\]/);
  });
  it('exits 2 with a message from the CLI', () => {
    mkdirSync('.scratch/sim-mts-args-strict', { recursive: true });
    const f = '.scratch/sim-mts-args-strict/p.json';
    writeFileSync(f, '{}');
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/summarize-partners.mts', f, 'abc'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('top: expected an integer in [1,inf], got abc');
  });
  it('summarize-partners prints usage on a missing file, no argument and --help', () => {
    const run = (...a: string[]) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/summarize-partners.mts', ...a], { encoding: 'utf8', timeout: 180_000 });
    const bad = run('--bogus');
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('usage:');
    expect(bad.stderr).not.toContain('node:fs');
    expect(run().status).toBe(2);
    const h = run('--help');
    expect(h.status).toBe(0);
    expect(h.stdout).toContain('usage:');
  });
});
