import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { heldByWorktree } from '../../tools/ci/pool-pacing';
import { simMismatch, type StaleClaimProbe } from '../../tools/ci/pool-check-next';
import { type Brief, readClaims, releaseStaleClaims, writeClaims } from '../../tools/ci/pool-check';

const NOW = Date.now();
const brief = (slug: string): Brief => ({ slug, files: [], shared: [], sim: false });
const probe: StaleClaimProbe = { mainCheckout: '/r', exists: (p) => p !== '/w/gone', mergedIntoMain: () => false };
const tmpRoot = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'hyg-'));
};

describe('pool:check claim hygiene', () => {
  it('releaseStaleClaims removes stale claims and prints one line each', () => {
    const root = tmpRoot();
    try {
      writeClaims(root, brief('gone-one'), '/w/gone', NOW);
      writeClaims(root, brief('live-one'), '/w/live', NOW);
      const lines = releaseStaleClaims(root, probe, NOW);
      expect(lines).toEqual(['released stale claim gone-one: worktree path missing']);
      expect([...readClaims(root, NOW).values()].map((c) => c.slug)).toEqual(['live-one']);
      expect(releaseStaleClaims(root, probe, NOW)).toEqual([]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  it('a re-claim by the worktree holding the slug is recognised (not paced)', () => {
    const root = tmpRoot();
    try {
      writeClaims(root, brief('mine'), '/w/me', NOW);
      const claims = readClaims(root, NOW);
      expect(heldByWorktree('mine', claims, '/w/me')).toBe(true);
      expect(heldByWorktree('mine', claims, '/w/other')).toBe(false);
      expect(heldByWorktree('nope', claims, '/w/me')).toBe(false);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  it('simMismatch flags front matter sim vs body Sim-blocked disagreements only', () => {
    expect(simMismatch('---\nsim: no\n---\nSim-blocked: yes\n')).toBe(true);
    expect(simMismatch('---\nsim: yes\n---\n## Sim-blocked\nno\n')).toBe(true);
    expect(simMismatch('---\nstatus: idea | sim: no | size: S\n---\nSim-blocked: yes\n')).toBe(true);
    expect(simMismatch('---\nsim: no\n---\nSim-blocked: no\n')).toBe(false);
    expect(simMismatch('---\nsim: no\n---\nbody\n')).toBe(false);
    expect(simMismatch('Sim-blocked: yes\n')).toBe(false);
  });
});
