import { describe, expect, it } from 'vitest';
import { rolledBackMergesIn, type GitRunner } from '../../tools/ci/rolled-back-merges';

/** A fake git: `n` merge-made reflog entries on main, of which only `hit` is in main..branch. */
function fakeGit(n: number, hit: string): { git: GitRunner; calls: string[][] } {
  const calls: string[][] = [];
  const git: GitRunner = (...a) => {
    calls.push(a);
    if (a[0] === 'reflog') return Array.from({ length: n }, (_, i) => `sha${String(i)}\tmerge b${String(i)}: Merge made by the 'ort' strategy.`).join('\n');
    if (a[0] === 'rev-list') return `${hit}\nother\n`;
    if (a[0] === 'log') return 'Merge hit (hit-1)\n';
    throw new Error(`unexpected git ${a.join(' ')}`);
  };
  return { git, calls };
}

describe('mq-add rolled-back merge scan cost', () => {
  it("uses a constant number of git calls however long main's reflog is (was 3 per merge, ~190 s on 7000 entries)", () => {
    const small = fakeGit(5, 'sha3');
    const big = fakeGit(5000, 'sha3');
    expect(rolledBackMergesIn(small.git, 'br')).toEqual([{ sha: 'sha3', subject: 'Merge hit (hit-1)' }]);
    expect(rolledBackMergesIn(big.git, 'br')).toEqual([{ sha: 'sha3', subject: 'Merge hit (hit-1)' }]);
    expect(big.calls.length).toBe(small.calls.length);
    expect(big.calls.length).toBeLessThanOrEqual(3);
  });

  it('reports nothing when no reflog merge is in main..branch', () => {
    expect(rolledBackMergesIn(fakeGit(10, 'zzz').git, 'br')).toEqual([]);
  });
});
