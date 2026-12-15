import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// The real save lives in IndexedDB (createSaveStore); localStorage is only a mirror. A module that builds
// createLocalSaveStore(browserStorage() ...) for the player's save loses writes (tour-clears, objectives screen did).
// Allowed: the storage module itself and test files.
const LOCAL_ONLY = /createLocalSaveStore\(\s*(browserStorage|safeLocalStorage)\(/;
const ALLOWED = /^src\/game\/platform\/storage\/|\.test\.ts$/;

export function localOnlyOffenders(files: Record<string, string>, allowed: RegExp = ALLOWED): string[] {
  return Object.entries(files)
    .filter(([f, text]) => !allowed.test(f) && LOCAL_ONLY.test(text))
    .map(([f]) => f);
}

describe('no localStorage-only save store for the real save', () => {
  it('the pattern flags a fixture when nothing is allowlisted, and the allowlist exempts the store module and tests', () => {
    const fx = {
      'src/game/platform/storage/create-save-store.ts': 'createLocalSaveStore(browserStorage() ?? m, now)',
      'src/game/app/tour-clears.dom.test.ts': 'createLocalSaveStore(browserStorage() ?? ls, now)',
      'src/ui/screens/bad.ts': 'const s = createLocalSaveStore(\n browserStorage() ?? x, now);',
    };
    expect(localOnlyOffenders(fx, /^$/)).toEqual(Object.keys(fx));
    expect(localOnlyOffenders(fx)).toEqual(['src/ui/screens/bad.ts']);
  });

  it('src has no such site', () => {
    const names = execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 30_000 }).split('\n').filter((f) => f.endsWith('.ts'));
    const files = Object.fromEntries(names.map((f) => [f, readFileSync(resolve(root, f), 'utf8')]));
    expect(names.length, 'scan listed no files').toBeGreaterThan(0);
    expect(localOnlyOffenders(files)).toEqual([]);
  });
});
