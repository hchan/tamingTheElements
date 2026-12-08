import { describe, expect, it } from 'vitest';
import { integrationRefusals, landBlockers, mergedBranchName, pushBlockers, type IntegrationInput } from '../../tools/ci/nightly-fix-logic-land';

const ok: IntegrationInput = { msLeft: 3600_000, mainCheckedOutHere: true, headIsMain: true, trackedClean: true, operationsInProgress: [], testedIsAncestor: true, mergeTreeClean: true, markersClean: true, forbidden: [] };

describe('nightly-fix-logic-land uncovered branches', () => {
  it('integrationRefusals: only an explicit noEnvOverride=false refuses', () => {
    expect(integrationRefusals({ ...ok, noEnvOverride: false })).toEqual(['CI, TTE_E2E_LOCAL or TTE_ALLOW_MAC_E2E is set; not integrating into main']);
    expect(integrationRefusals({ ...ok, noEnvOverride: true })).toEqual([]);
    expect(integrationRefusals(ok)).toEqual([]);
  });
  it('integrationRefusals: exact messages and order', () => {
    expect(integrationRefusals({ ...ok, msLeft: 0, forbidden: ['a', 'b'], operationsInProgress: ['x', 'y'] })).toEqual([
      'not enough time left to integrate into main',
      'git operation in progress: x, y',
      'merged diff touches forbidden paths: a, b',
    ]);
  });
  it('pushBlockers: exact messages in order', () => {
    expect(pushBlockers({ hasCommits: false, shaOnOrigin: true, mergeOk: true, forbidden: ['p'], markersClean: true, gatePushOk: false, rerunGreen: true, originUnmoved: false, noEnvOverride: true })).toEqual([
      'nothing to push',
      'merged diff touches forbidden paths: p',
      'gate:push failed',
      'origin/main moved during the run',
    ]);
  });
  it('landBlockers: exact message order for several failures', () => {
    const l = { shaIsHex: false, noEnvOverride: true, beforeDeadline: false, sameSpecsGreen: true, gateCommitOk: true, collateralOk: false, mergeOk: true, integrated: true, originIsAncestor: true, hasCommits: false };
    expect(landBlockers(l)).toEqual([
      'the merge commit sha is not full hex; no push',
      'hard stop reached before the push',
      'the full run on the merged commit has new reds',
      'nothing to push',
    ]);
  });
  it('mergedBranchName: custom prefix, -19 is the last slot', () => {
    expect(mergedBranchName('d', () => false, 'nightly-fix-kept')).toBe('nightly-fix-kept/d');
    expect(mergedBranchName('d', (n) => n !== 'nightly-fix-kept/d-19', 'nightly-fix-kept')).toBe('nightly-fix-kept/d-19');
    expect(mergedBranchName('d', (n) => n !== 'nightly-fix-kept/d-20', 'nightly-fix-kept')).toBeUndefined();
  });
});
