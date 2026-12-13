import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { claimIdea, lockDirFor } from '../../tools/ci/idea-claim';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

const roots: string[] = [];
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

function setup(): { ideas: string; locks: string } {
  const root = mkdtempSync(join(scratchRoot(), 'idea-claim-'));
  roots.push(root);
  for (const d of ['brainstorm', 'in-progress', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
  return { ideas: join(root, 'ideas'), locks: join(root, 'locks') };
}

describe('claimIdea', () => {
  it('releases the lock when a step after the mkdir throws, so a retry is not stuck on 11', () => {
    const { ideas, locks } = setup();
    writeFileSync(join(ideas, 'brainstorm', 'a.md'), 'x');
    rmSync(join(ideas, 'in-progress'), { recursive: true });
    writeFileSync(join(ideas, 'in-progress'), 'not a directory');
    expect(() => claimIdea(ideas, locks, 'a')).toThrow();
    expect(existsSync(join(locks, 'a'))).toBe(false);
    rmSync(join(ideas, 'in-progress'));
    expect(claimIdea(ideas, locks, 'a').code).toBe(0);
  });
  it('puts the file back and releases the lock when the read after the rename throws', () => {
    const { ideas, locks } = setup();
    mkdirSync(join(ideas, 'brainstorm', 'a.md'));
    expect(() => claimIdea(ideas, locks, 'a')).toThrow();
    expect(existsSync(join(locks, 'a'))).toBe(false);
    expect(existsSync(join(ideas, 'brainstorm', 'a.md'))).toBe(true);
    expect(existsSync(join(ideas, 'in-progress', 'a.md'))).toBe(false);
  });
  it('moves a brainstorm idea to in-progress, once', () => {
    const { ideas, locks } = setup();
    writeFileSync(join(ideas, 'brainstorm', 'a.md'), 'x');
    expect(claimIdea(ideas, locks, 'a').code).toBe(0);
    expect(existsSync(join(ideas, 'in-progress', 'a.md'))).toBe(true);
    expect(claimIdea(ideas, locks, 'a').code).toBe(11);
  });
  it('refuses a second claim through the lock even if the file is back', () => {
    const { ideas, locks } = setup();
    writeFileSync(join(ideas, 'brainstorm', 'a.md'), 'x');
    mkdirSync(join(locks, 'a'), { recursive: true });
    expect(claimIdea(ideas, locks, 'a').code).toBe(11);
    expect(existsSync(join(ideas, 'brainstorm', 'a.md'))).toBe(true);
  });
  it('reports done, unknown and bad slugs', () => {
    const { ideas, locks } = setup();
    writeFileSync(join(ideas, 'done', 'd.md'), 'x');
    expect(claimIdea(ideas, locks, 'd').code).toBe(10);
    expect(claimIdea(ideas, locks, 'nope').code).toBe(2);
    expect(claimIdea(ideas, locks, '../x').code).toBe(2);
  });
  it('sets status: in-progress on the claimed file', () => {
    const { ideas, locks } = setup();
    writeFileSync(join(ideas, 'brainstorm', 'a.md'), '---\nstatus: idea\npriority: low\n---\n\n# a\n');
    expect(claimIdea(ideas, locks, 'a').code).toBe(0);
    const t = readFileSync(join(ideas, 'in-progress', 'a.md'), 'utf8');
    expect(t).toContain('status: in-progress');
    expect(t).not.toContain('status: idea');
    expect(t).toContain('priority: low');
  });
  it('an unknown slug returns 2 and can be claimed once the file exists', () => {
    const { ideas, locks } = setup();
    expect(claimIdea(ideas, locks, 'late').code).toBe(2);
    expect(existsSync(join(locks, 'late'))).toBe(false);
    writeFileSync(join(ideas, 'brainstorm', 'late.md'), '---\nstatus: idea\n---\n');
    expect(claimIdea(ideas, locks, 'late').code).toBe(0);
  });
});

describe('lockDirFor', () => {
  it('keeps an absolute common dir unchanged and joins a relative one to the toplevel', () => {
    expect(lockDirFor('/repo/wt', '/repo/.git')).toBe('/repo/.git/tte-gate/idea-claims');
    expect(lockDirFor('/repo', '.git')).toBe('/repo/.git/tte-gate/idea-claims');
  });
});
