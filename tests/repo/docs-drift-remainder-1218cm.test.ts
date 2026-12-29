import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARCADE_AI_STALE_TICKS } from '../../src/core/agents/scripted-ai/arcade-steer';
import { repoRoot as ROOT } from './helpers/repo-root';
import { existsInRepo } from './helpers/repo-files';

const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

describe('docs drift remainder 1218cm', () => {
  it('BRANCHING.md names the file that defines dispatchPages', () => {
    expect(read('tools/ci/nightly-push.ts')).toContain('export function dispatchPages(');
    expect(read('tools/ci/push-slot.ts')).not.toContain('export function dispatchPages(');
    expect(read('docs/BRANCHING.md')).toContain('`dispatchPages` in `tools/ci/nightly-push.ts`');
  });

  it('FUN-DESIGN.md quotes the real ARCADE_AI_STALE_TICKS value', () => {
    expect(read('docs/FUN-DESIGN.md')).toContain(`\`ARCADE_AI_STALE_TICKS\` (${String(ARCADE_AI_STALE_TICKS)} ticks)`);
  });

  it('legacy INVENTORY.md marks art/ homes as planned while art/ is absent', () => {
    const inv = read('docs/legacy/INVENTORY.md');
    expect(existsInRepo(ROOT, 'art')).toBe(false);
    expect(inv).toContain('`art/` is not in the tree yet');
    expect(existsSync(join(ROOT, 'imgWorkArea'))).toBe(true);
    expect(existsSync(join(ROOT, 'visio'))).toBe(true);
  });
});
