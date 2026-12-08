import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// tools/ci reads the platform only through currentPlatform() (tools/ci/platform.ts) so tests can set TTE_PLATFORM.
// Allowlist: files owned by other work packages, to be converted and removed from this list.
const ALLOW = new Set([
  'platform.ts', 'run-ledger.ts', 'gate.ts', 'pc-remote.ts', 'pc-gate.ts', 'pc-gate-logic.ts', 'pc-gate-notify.ts',
  'redmain-fix.ts', 'nightly-install.ts', 'check-builder.ts', 'clean-tree-test.ts',
]);

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []);
}

describe('tools/ci platform access', () => {
  it('reads process.platform only in platform.ts and the allowlist', () => {
    const root = join(process.cwd(), 'tools/ci');
    const bad = walk(root)
      .map((f) => f.slice(root.length + 1))
      .filter((f) => !ALLOW.has(f))
      .filter((f) => /process\.platform/.test(readFileSync(join(root, f), 'utf8')));
    expect(bad, `use currentPlatform() from tools/ci/platform.ts in: ${bad.join(', ')}`).toEqual([]);
  });
});
