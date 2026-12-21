import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ORPHAN_CLAIM_MIN_MS, type StaleClaimProbe } from '../../tools/ci/pool-check-next';
import { readClaims, releaseStaleClaims, writeClaims } from '../../tools/ci/pool-claim-store';

const H = 3_600_000;
const NOW = 100 * H;
const WT = '/w/live';
const ideas = new Set(['has-brainstorm', 'has-progress']);
const probe: StaleClaimProbe = {
  mainCheckout: '/r',
  exists: () => true,
  mergedIntoMain: () => false,
  hasIdea: (slug) => ideas.has(slug),
};
const scratch = resolve(import.meta.dirname, '../../.scratch');
const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

function seed(slug: string, ageMs: number): string {
  const root = (mkdirSync(scratch, { recursive: true }), mkdtempSync(join(scratch, 'orphan-claims-')));
  dirs.push(root);
  writeClaims(root, { slug, files: [], shared: [], sim: false }, WT, NOW - ageMs);
  return root;
}

describe('pool:check releases orphan claims (pool-check-release-orphan-claims-1220)', () => {
  it('releases a 3 h old claim with no idea file', () => {
    const root = seed('ghost', 3 * H);
    expect(releaseStaleClaims(root, probe, NOW).map((l) => l.split(':')[0])).toEqual(['released stale claim ghost']);
    expect(readClaims(root, NOW).size).toBe(0);
  });
  it('keeps a 3 h old claim whose idea exists (brainstorm or in-progress)', () => {
    for (const slug of ideas) {
      const root = seed(slug, 3 * H);
      expect(releaseStaleClaims(root, probe, NOW)).toEqual([]);
      expect(readClaims(root, NOW).size).toBeGreaterThan(0);
    }
  });
  it('keeps a 1 h old orphan (under the threshold)', () => {
    expect(ORPHAN_CLAIM_MIN_MS).toBe(2 * H);
    const root = seed('ghost', H);
    expect(releaseStaleClaims(root, probe, NOW)).toEqual([]);
  });
});
