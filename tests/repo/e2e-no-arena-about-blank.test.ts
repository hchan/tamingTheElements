import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const E2E = join(__dirname, '..', 'e2e');

/** Every `goto('about:blank')` under tests/e2e: how many, and why no live arena is left by it. */
const ALLOWED: Record<string, { count: number; reason: string }> = {
  'damaged-save.spec.ts': { count: 1, reason: 'leaves the menu or Settings, never an arena, and reloads the same saved storage' },
  'support/transient-nav.ts': { count: 1, reason: 'the first load lost a code file, so there is no arena to leave' },
};

describe('leaving a live arena in e2e (e2e-boots-survive-lost-file-1229)', () => {
  it('uses freshPage, not about:blank: unloading an arena took over 20 s on a loaded PC', () => {
    const found: Record<string, number> = {};
    for (const file of readdirSync(E2E, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue;
      const count = readFileSync(join(E2E, file), 'utf8').match(/goto\(\s*['"`]about:blank/g)?.length;
      if (count) found[file] = count;
    }
    expect(found).toEqual(Object.fromEntries(Object.entries(ALLOWED).map(([file, a]) => [file, a.count])));
  });
});
