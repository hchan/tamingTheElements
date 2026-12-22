import { describe, expect, it } from 'vitest';
import { orderLongestFirst, splitHead } from '../../tools/ci/e2e-order';
import { parseArgs } from '../../tools/ci/e2e-route-args';
import { buildSpec, ORDERED_CONFIG, snapshotHasFile } from '../../tools/ci/e2e-route-remote';
import { execFileSync } from 'node:child_process';

const durations = { specs: { 'a.spec.ts': { sec: 10 }, 'b.spec.ts': { sec: 500 }, 'c.spec.ts': { sec: 100 }, 'd.spec.ts': { sec: 100 } } };

describe('e2e longest-first order', () => {
  it('sorts by descending cost, ties by name', () => {
    expect(orderLongestFirst(durations, ['a.spec.ts', 'c.spec.ts', 'b.spec.ts', 'd.spec.ts'])).toEqual(['b.spec.ts', 'c.spec.ts', 'd.spec.ts', 'a.spec.ts']);
  });
  it('puts specs missing from the durations at the tail, by name', () => {
    expect(orderLongestFirst(durations, ['z.spec.ts', 'a.spec.ts', 'new.spec.ts', 'b.spec.ts'])).toEqual(['b.spec.ts', 'a.spec.ts', 'new.spec.ts', 'z.spec.ts']);
  });
  it('takes only the costliest known specs as the head; the rest keep name order', () => {
    expect(splitHead(durations, ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'd.spec.ts', 'new.spec.ts'], 2)).toEqual({ head: ['b.spec.ts', 'c.spec.ts'], rest: ['a.spec.ts', 'd.spec.ts', 'new.spec.ts'] });
  });
  it('the full lane command uses the ordered config, other lanes do not', () => {
    const src = { sha: 'abc' } as never;
    const p = parseArgs(['run']);
    expect(buildSpec(p, 'id', 'full', src).command).toEqual(expect.arrayContaining(['--config', ORDERED_CONFIG]));
    expect(buildSpec(p, 'id', 'short', src).command).not.toContain(ORDERED_CONFIG);
  });
  it('a full run on a commit without the ordered config uses the default config (job 20261222-120930 failed in 9 s)', () => {
    const src = { sha: 'abc' } as never;
    const cmd = buildSpec(parseArgs(['run']), 'id', 'full', src, false, '', false).command;
    expect(cmd).not.toContain(ORDERED_CONFIG);
    expect(cmd).not.toContain('--config');
  });
  it('snapshotHasFile reads the snapshot commit, not the working tree', () => {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 30_000 }).trim();
    expect(snapshotHasFile(process.cwd(), head, 'package.json')).toBe(true);
    expect(snapshotHasFile(process.cwd(), head, 'no-such-file.config.ts')).toBe(false);
  });
});
