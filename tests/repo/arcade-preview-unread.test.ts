import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Built from pieces so this file does not match itself.
const KEY = new RegExp('ARCADE_' + 'PREVIEW|arcade' + 'Preview');

/** Files that may mention the legacy preview key: it is kept only so old saves load; nothing reads it. */
const ALLOWED = [
  'src/game/platform/arcade-setting.ts',
  'src/game/platform/storage/create-save-store.test.ts',
  'src/ui/screens/settings.test.ts',
  'src/ui/screens/settings.ts',
  'tests/visual/capture-arcade.spec.ts',
];

describe('legacy arcade preview key stays unread', () => {
  it('is mentioned only by the allowlisted files', () => {
    const files = execFileSync('git', ['ls-files', 'src', 'tests'], { encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(100);
    const hits = files.filter((f) => KEY.test(readFileSync(f, 'utf8'))).sort();
    expect(hits).toEqual([...ALLOWED].sort());
  });
});
