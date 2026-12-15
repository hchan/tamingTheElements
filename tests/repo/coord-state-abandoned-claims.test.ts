import { describe, expect, it } from 'vitest';
import { abandonedClaims, LIVE_STALE_MS, overtimeSimClaims, type LiveRow } from '../../tools/ci/coord-state';
import { SIM_CLAIM_MAX_MS } from '../../tools/ci/pool-lock-verdict';

const NOW = Date.parse('2026-12-15T12:00:00Z');
const row = (agent: string, idea: string, ageMs: number): LiveRow => ({ agent, worktree: '', port: '', idea, model: '', started: '', lastOutput: new Date(NOW - ageMs).toISOString(), state: '' });
const claim = (slug: string, ageMs: number, key?: string) => ({ slug, worktree: '/w', since: NOW - ageMs, ...(key ? { key } : {}) });

describe('abandonedClaims', () => {
  it('skips a claim at or under the stale boundary', () => {
    expect(abandonedClaims([claim('a', LIVE_STALE_MS)], [], NOW)).toEqual([]);
    expect(abandonedClaims([claim('a', LIVE_STALE_MS + 1)], [], NOW)).toEqual([{ slug: 'a', reason: 'no running agent in live.md' }]);
  });
  it('matches live rows by idea substring or agent id', () => {
    expect(abandonedClaims([claim('a', LIVE_STALE_MS * 2)], [row('x', 'idea a-long', 0)], NOW)).toEqual([]);
    expect(abandonedClaims([claim('a', LIVE_STALE_MS * 2)], [row('a', 'other', 0)], NOW)).toEqual([]);
  });
  it('flags a claim whose rows are all quiet, not one with a fresh row', () => {
    const old = LIVE_STALE_MS + 1;
    expect(abandonedClaims([claim('a', old * 2)], [row('x', 'a', old), row('y', 'a', old)], NOW)).toEqual([{ slug: 'a', reason: 'agent output quiet for 15+ min' }]);
    expect(abandonedClaims([claim('a', old * 2)], [row('x', 'a', old), row('y', 'a', LIVE_STALE_MS)], NOW)).toEqual([]);
  });
});

describe('overtimeSimClaims', () => {
  it('reports only key sim claims strictly over the limit', () => {
    const got = overtimeSimClaims([claim('s1', SIM_CLAIM_MAX_MS + 1, 'sim'), claim('s2', SIM_CLAIM_MAX_MS, 'sim'), claim('f', SIM_CLAIM_MAX_MS * 2, 'file'), claim('n', SIM_CLAIM_MAX_MS * 2)], NOW);
    expect(got).toEqual([{ slug: 's1', reason: 'sim claim held 2h00m, over the 2h00m limit' }]);
  });
});
