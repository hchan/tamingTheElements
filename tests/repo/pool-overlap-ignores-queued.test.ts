import { expect, it } from 'vitest';
import { overlapHolders } from '../../tools/ci/pool-lock-verdict';
import { queuedClaimSlugs } from '../../tools/ci/pool-queued-slugs';

const now = Date.now();
const holder = { slug: 'e2e-lean-preload-1221', files: ['tests/e2e/helpers/preload.ts'], since: now };
const want = { slug: 'e2e-lean-preload-heroes-1221', files: ['tests/e2e/helpers/preload.ts'], shared: [], sim: false };

it('a running claim blocks a file overlap, a queued one does not', () => {
  expect(overlapHolders(want, [holder], now)).toHaveLength(1);
  const queued = queuedClaimSlugs('worktree-agent-1\tMerge lean preload (e2e-lean-preload-1221)\n', '');
  expect(overlapHolders(want, [holder], now, queued)).toEqual([]);
});

it('queuedClaimSlugs skips rows the runner already finished and reads branch and wp-id', () => {
  const q = 'worktree-a\tMerge x (slug-a)\nworktree-b\tMerge y (slug-b)\n';
  const s = queuedClaimSlugs(q, 'mq: worktree-b rc=0\n');
  expect(s.has('slug-a') && s.has('worktree-a') && s.has('a')).toBe(true);
  expect(s.has('slug-b')).toBe(false);
  expect(queuedClaimSlugs(undefined, undefined).size).toBe(0);
});
