import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classedCandidates, mergedUnmoved } from '../../tools/ci/pool-check';

import { repoRoot as root } from './helpers/repo-root';
const git = (a: readonly string[]): string => execFileSync('git', [...a], { cwd: root, encoding: 'utf8', timeout: 60_000 });

describe('merged-but-unmoved sweep (pool-next-merged-unmoved-sweep)', () => {
  // These ideas had an implementing merge but remaining work: each carries an explicit `- OPEN slice:` bullet, so `--next` stops listing them.
  it.each(['rearch-evidence-and-single-pusher'])('%s is not flagged merged-but-unmoved', (slug) => {
    const f = ['brainstorm', 'in-progress'].map((d) => join(root, 'ideas', d, `${slug}.md`)).find((c) => existsSync(c)) ?? join(root, 'ideas/brainstorm', `${slug}.md`);
    expect(existsSync(f), `${f} must still exist (drop the slug from this list once it moves)`).toBe(true);
    expect(mergedUnmoved(slug, readFileSync(f, 'utf8'), git)).toBeUndefined();
  });

  it('--next candidates skip a brainstorm stub that already has an ideas/done file', () => {
    mkdirSync(join(root, '.scratch'), { recursive: true });
    const top = mkdtempSync(join(root, '.scratch', 'sweep-'));
    try {
      for (const d of ['brainstorm', 'done']) mkdirSync(join(top, 'ideas', d), { recursive: true });
      writeFileSync(join(top, 'ideas/brainstorm/stale-stub-slug.md'), '---\nstatus: idea\n---\n# Stub\n\nWork.\n');
      writeFileSync(join(top, 'ideas/done/stale-stub-slug.md'), '---\nstatus: done\n---\n# Stub\n');
      expect(classedCandidates(top, new Map(), false).map((c) => c.slug)).not.toContain('stale-stub-slug');
    } finally { rmSync(top, { recursive: true, force: true }); }
  });
});
