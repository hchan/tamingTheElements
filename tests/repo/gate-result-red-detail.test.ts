import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { redDetail, redDetailFromReport, withGateResult } from '../../tools/ci/gate-result';

const dirs: string[] = [];
const mk = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'grd-'));
  dirs.push(d);
  execFileSync('git', ['init', '-q'], { timeout: 60_000, cwd: d });
  execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x'], { timeout: 60_000, cwd: d });
  return d;
};
const read = (d: string): Record<string, unknown> => JSON.parse(readFileSync(join(d, '.scratch', 'gate-result.json'), 'utf8')) as Record<string, unknown>;

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('redDetail', () => {
  it('finds file:line in tsc, vitest and eslint output, else the bare step', () => {
    expect(redDetail('typecheck', "src/a/b.ts(12,5): error TS2322: nope")).toBe('typecheck src/a/b.ts:12');
    expect(redDetail('test', ' ❯ tests/repo/x.test.ts:34:7\n   expected 1')).toBe('test tests/repo/x.test.ts:34');
    expect(redDetail('lint', '/abs/tools/ci/y.ts\n  7:3  error  no-undef  rule\n')).toBe('lint /abs/tools/ci/y.ts:7');
    expect(redDetail('depcruise', 'no location here')).toBe('depcruise');
  });

  it('takes the first failing block of a gate:fast report', () => {
    const rep = '--- typecheck ---\nsrc/q.ts(3,1): error TS1\n  FAIL typecheck 2 s\n--- lint ---\nz.ts:9:1\n';
    expect(redDetailFromReport(rep)).toBe('typecheck src/q.ts:3');
    expect(redDetailFromReport('  ok   lint 1 s\n')).toBeUndefined();
  });
});

describe('withGateResult detail', () => {
  it('records detail on a non-zero exit and no detail key on green', async () => {
    const red = mk();
    await withGateResult(red, 'commit', () => Promise.resolve(1), () => 'lint src/x.ts:4');
    expect(read(red)).toMatchObject({ exit: 1, detail: 'lint src/x.ts:4' });
    const green = mk();
    await withGateResult(green, 'commit', () => Promise.resolve(0), () => 'stale');
    expect('detail' in read(green)).toBe(false);
  });
});
