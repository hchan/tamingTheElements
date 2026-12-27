import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classedCandidates } from '../../tools/ci/pool-check';

import { repoRoot as root } from './helpers/repo-root';

describe('merged-but-unmoved sweep (pool-next-merged-unmoved-sweep)', () => {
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
