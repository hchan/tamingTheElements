import { describe, expect, it } from 'vitest';
import { jobKey, type JobSpec } from '../../tools/ci/pc-job';

const spec = (args: string[], over: Partial<JobSpec> = {}): JobSpec => ({
  id: 'e2e-short-20260101-000000-abcd',
  lane: 'short',
  tree: 't'.repeat(40),
  source: { sha: 'a'.repeat(40) },
  command: ['corepack', 'pnpm', 'exec', 'playwright', 'test', '--', ...args],
  env: {},
  fetch: [],
  preflight: false,
  ...over,
});
const key = (args: string[], over: Partial<JobSpec> = {}): string => jobKey(spec(args, over), '', 1);

describe('jobKey spec args', () => {
  it('keeps option values bound to their option', () => {
    expect(key(['--grep', 'a', '--project', 'b'])).not.toBe(key(['--grep', 'b', '--project', 'a']));
  });
  it('still shares a key across spec file order', () => {
    expect(key(['b.spec.ts', 'a.spec.ts'])).toBe(key(['a.spec.ts', 'b.spec.ts']));
    expect(key(['--grep', 'x', 'b.spec.ts', 'a.spec.ts'])).toBe(key(['--grep', 'x', 'a.spec.ts', 'b.spec.ts']));
  });
  it('hashes the tree, not the sha', () => {
    expect(key(['a.spec.ts'], { source: { sha: 'b'.repeat(40) } })).toBe(key(['a.spec.ts']));
  });
});
