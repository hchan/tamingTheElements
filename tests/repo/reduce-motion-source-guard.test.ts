import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

const NEEDLE = 'prefers-reduced-motion';

/** path -> why the string may appear. Code sites use getPrefs().reduceMotion (Settings choice, else the OS, resolved in prefs.ts), never the raw query. */
const ALLOW: Record<string, string> = {
  'src/game/platform/a11y/prefs.ts': 'the prefs module (reads the OS query once)',
  'src/game/app/main.ts': 'OS media-query change listener feeding the prefs module',
  'src/core/save/v1.ts': 'comment only',
  'src/ui/screens/portal-fx.ts': 'comment only',
};

describe('reduce-motion source guard', () => {
  const files = readdirSync(join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => join('src', f));
  const scanned = files.length;
  const hits = files
    .filter((f) => readFileSync(join(repoRoot, f), 'utf8').includes(NEEDLE));

  it('the scan covers the whole src tree', () => {
    expect(scanned).toBeGreaterThan(50);
  });

  it('no src .ts file reads the OS reduce-motion query outside the allowlist', () => {
    expect(hits.filter((f) => !(f in ALLOW))).toEqual([]);
  });

  it.each(Object.keys(ALLOW))('allowlist entry %s still contains the string', (f) => {
    expect(hits).toContain(f);
  });
});
