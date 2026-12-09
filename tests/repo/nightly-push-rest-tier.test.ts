import { describe, expect, it } from 'vitest';
import { pushRoute } from '../../tools/ci/nightly-push';
import { nightVerdict, secondChancePick, type HistoryGit } from '../../tools/ci/nightly-push-history';
import type { NightlyStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

// Detection only (idea nightly-tier-ledger-and-push-check, item 2): nightVerdict and pushRoute read `state` alone, so a rest-tier
// pass is pushable today. The `it.fails` cases pin that gap; the fixer who makes nightly-push tier-aware turns each into a plain `it`.

const SHA = fakeSha('a');
const TONIGHT = 'b'.repeat(40);

const status = (tier: 'rest' | 'important', sha = SHA): NightlyStatus => ({
  schema: 1, tier, state: 'pass', sha, rawId: 'r', startedAt: 's', finishedAt: 'f', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '',
});
const git: HistoryGit = { env: {}, repo: '.', run: (_c, args) => ({ code: args[0] === 'merge-base' && args[2] === 'origin/main' ? 0 : 1, stdout: '', stderr: '' }) };

describe('nightly push and the e2e tier', () => {
  it('an important-tier pass is pushable', () => {
    expect(nightVerdict(status('important'))).toBe('green');
    expect(pushRoute({ st: status('important'), usable: true })).toBe('clean');
  });

  // KNOWN-BUG:nightly-tier-ledger-and-push-check (fixer: turn into `it`)
  it.fails('a rest-tier pass is NOT pushable on the clean route', () => {
    expect(pushRoute({ st: status('rest'), usable: true })).not.toBe('clean');
  });

  // KNOWN-BUG:nightly-tier-ledger-and-push-check (fixer: turn into `it`)
  it.fails('a rest-tier pass is NOT picked as the second-chance last-green sha', () => {
    const rest = JSON.stringify(status('rest', SHA));
    // A red tonight, so the pick chain reaches lastCleanRun.
    const red = JSON.stringify({ ...status('important', TONIGHT), state: 'red', unrecorded: [{ file: 'x', title: 't' }], failed: [{ file: 'x', title: 't' }] });
    expect(secondChancePick([rest, red], TONIGHT, git).kind).not.toBe('last-green');
  });
});
