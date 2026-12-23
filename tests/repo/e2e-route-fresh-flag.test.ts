import { describe, expect, it } from 'vitest';
import { buildSpec, parseArgs } from '../../tools/ci/e2e-route';
import { jobKey } from '../../tools/ci/pc-job';

// idea e2e-router-fresh-run-1221: identical short runs share a job key and the server reuses a green; --fresh must break that.
const src = { sha: 'a'.repeat(40), bytes: 0, tree: 'tree-1' };
const key = (...argv: string[]): string => {
  const p = parseArgs(['run', ...argv]);
  const spec = buildSpec(p, 'i-1', 'short', src);
  return jobKey(spec, spec.command.join(' '), 1);
};
describe('--fresh', () => {
  it('without it the key is identical across calls', () => {
    expect(key('a.spec.ts')).toBe(key('a.spec.ts'));
  });
  it('with it the key differs per call and the flag is not passed to Playwright', () => {
    expect(key('--fresh', 'a.spec.ts')).not.toBe(key('--fresh', 'a.spec.ts'));
    expect(key('--fresh', 'a.spec.ts')).not.toBe(key('a.spec.ts'));
    expect(parseArgs(['run', '--fresh', 'a.spec.ts']).rest).toEqual(['a.spec.ts']);
  });
});
