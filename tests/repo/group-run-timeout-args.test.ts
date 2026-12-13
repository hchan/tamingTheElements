/** tools/ci/group-run.ts: a non-numeric or non-positive timeout is a usage error (code 2) and nothing runs (real process). */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const dir = join(root, '.scratch', 'group-run-timeout-nan');

interface Result {
  code: number;
  timedOut: boolean;
  error: string;
}

function run(timeout: string, marker: string): Result {
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(root, 'tools/ci/group-run.ts'), root, timeout, 'touch', marker], {
    cwd: root,
    encoding: 'utf8',
  });
  return JSON.parse(r.stdout.trim().split('\n').at(-1) ?? '{}') as Result;
}

describe('group-run timeout argument', () => {
  mkdirSync(dir, { recursive: true });
  for (const bad of ['abc', '0', '-5', '1.5', '10ms']) {
    it(`rejects timeout '${bad}' with usage code 2 and runs nothing`, () => {
      const marker = join(dir, `marker-${Buffer.from(bad).toString('hex')}`);
      rmSync(marker, { force: true });
      const res = run(bad, marker);
      expect(res.code).toBe(2);
      expect(res.error).toContain('usage');
      expect(existsSync(marker)).toBe(false);
    });
  }

  it('still runs the command for a valid timeout', () => {
    const marker = join(dir, 'marker-valid');
    rmSync(marker, { force: true });
    const res = run('20000', marker);
    expect(res).toMatchObject({ code: 0, timedOut: false });
    expect(existsSync(marker)).toBe(true);
    rmSync(marker, { force: true });
  });
});
