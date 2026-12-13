import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/legacy/INVENTORY.md must not claim the "New home" paths "do not exist yet" while any
// backticked full `src/...` path in it already exists.
describe('legacy inventory New-home claim', () => {
  it('does not say "do not exist yet" when a listed src/ path exists', () => {
    const text = readFileSync(join(root, 'docs/legacy/INVENTORY.md'), 'utf8');
    const built = [...text.matchAll(/`(src\/[^`\s*{}]+\.[a-z]+)`/g)]
      .map((m) => m[1] as string)
      .filter((p) => existsSync(join(root, p)));
    expect(built.length).toBeGreaterThan(0);
    if (/do not exist yet/i.test(text)) expect(built, 'stale "do not exist yet" claim').toEqual([]);
  });
});
