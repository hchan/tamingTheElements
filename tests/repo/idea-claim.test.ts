import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { claimIdea } from '../../tools/ci/idea-claim';

function setup(): { ideas: string; locks: string } {
  const root = mkdtempSync(join(tmpdir(), 'idea-claim-'));
  for (const d of ['brainstorm', 'in-progress', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
  return { ideas: join(root, 'ideas'), locks: join(root, 'locks') };
}

describe('claimIdea', () => {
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
});
