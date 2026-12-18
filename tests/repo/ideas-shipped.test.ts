import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergedSlugs as mergedSlugsOfMover } from '../../tools/ci/idea-move-stale';
import { mergedSlugs, staleIdeas } from '../../tools/ci/ideas-shipped';

describe('ideas:shipped', () => {
  it('flags an idea whose slug is in a Merge subject and not an unmatched one', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'stale-'));
    for (const d of ['brainstorm', 'in-progress', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
    writeFileSync(join(root, 'ideas/brainstorm/shipped-one.md'), 'x');
    writeFileSync(join(root, 'ideas/in-progress/shipped-two.md'), 'x');
    writeFileSync(join(root, 'ideas/brainstorm/not-yet.md'), 'x');
    writeFileSync(join(root, 'ideas/done/shipped-three.md'), 'x');
    const log = 'Merge Merge Do thing (shipped-one)\nMerge Other (shipped-two)\nMerge branch foo\nPlain (not-yet)\n';
    expect(mergedSlugs(log)).toEqual(new Set(['shipped-one', 'shipped-two']));
    expect(staleIdeas(root, log)).toEqual(['ideas/brainstorm/shipped-one.md', 'ideas/in-progress/shipped-two.md']);
  });

  it('matches (<slug>-wp) subjects but not a slug that merely shares a prefix', () => {
    const log = 'Merge close out (archon-board-layer-closeout-wp)\nMerge Other (foo-bar)\nMerge Third (foo-wp-extra)\n';
    const merged = mergedSlugs(log);
    expect(merged.has('archon-board-layer-closeout')).toBe(true);
    expect(merged.has('foo')).toBe(false);
    expect(merged.has('foo-wp')).toBe(false);
  });

  it('the mover (which writes) accepts free text but only the exact id, never a slice id', () => {
    // 2026-12-17: the merge queue writes `Merge <free text> (<slug>)`, so the mover takes any text before the id; the id
    // must be exactly `<slug>` or `<slug>-wp`, so a slice id (`<slug>-<slice>`) never moves the parent. Open slices and
    // `## Owed` ideas are skipped by moveMergedIdeas itself (tests/repo/idea-move-stale-in-progress.test.ts).
    const log = ['Merge Merge heal and freeze presentation fx slice A (archon-freeze-heal-remove)', 'Merge Ember Moth visibility follow-up idea (ember-moth-visibility-wp)', 'Merge done-idea (done-idea-wp)', 'Merge signature-slot3-echo (signature-slot3-echo-dark)', 'Merge wispera-fearful-lightning (wispera-fearful-lightning-render)', 'Merge exact (exact)'];
    const moved = mergedSlugsOfMover(log);
    expect(moved.has('archon-freeze-heal-remove')).toBe(true);
    expect(moved.has('ember-moth-visibility')).toBe(true);
    expect(moved.has('done-idea')).toBe(true);
    expect(moved.has('exact')).toBe(true);
    expect(moved.has('signature-slot3-echo')).toBe(false);
    expect(moved.has('wispera-fearful-lightning')).toBe(false);
  });
});
