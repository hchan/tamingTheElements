import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { classedCandidates } from '../../tools/ci/pool-check';
import { inferSim } from '../../tools/ci/pool-check-sim';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'pool-check-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('pool-check sim inference', () => {
  it('explicit front matter wins, sim words give yes, vague words unknown, else no', () => {
    expect(inferSim('---\nsim: no\n---\ntouches src/core')).toBe('no');
    expect(inferSim('---\nsim: yes\n---\ndocs only')).toBe('yes');
    expect(inferSim('Bump SIM_VERSION and re-record goldens')).toBe('yes');
    expect(inferSim('Retune the ability data for Fiara')).toBe('yes');
    expect(inferSim('Improve the menu button layout')).toBe('no');
    expect(inferSim('Maybe the balance feels off in 3v3')).toBe('unknown');
  });
  it('classedCandidates tags sim=no for a plain idea (was unknown)', () => {
    mkdirSync(join(root, 'ideas/brainstorm'), { recursive: true });
    writeFileSync(join(root, 'ideas/brainstorm/plain.md'), '---\nstatus: idea\n---\n# Plain\n\nTweak the menu css.\n');
    expect(classedCandidates(root, new Map(), false).find((c) => c.slug === 'plain')?.sim).toBe('no');
  });
});
