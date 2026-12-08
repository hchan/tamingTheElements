import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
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
});
