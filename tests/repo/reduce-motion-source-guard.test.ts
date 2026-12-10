import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const NEEDLE = 'prefers-reduced-motion';

/** path -> why the string may appear. Code sites use getPrefs().reduceMotion (Settings choice, else the OS, resolved in prefs.ts), never the raw query. */
const ALLOW: Record<string, string> = {
  'src/game/platform/a11y/prefs.ts': 'the prefs module (reads the OS query once)',
  'src/game/app/main.ts': 'OS media-query change listener feeding the prefs module',
  'src/core/save/v1.ts': 'comment only',
  'src/ui/screens/portal-fx.ts': 'comment only',
};

describe('reduce-motion source guard', () => {
  const hits = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => join('src', f))
    .filter((f) => readFileSync(f, 'utf8').includes(NEEDLE));

  it('no src .ts file reads the OS reduce-motion query outside the allowlist', () => {
    expect(hits.filter((f) => !(f in ALLOW))).toEqual([]);
  });

  it.each(Object.keys(ALLOW))('allowlist entry %s still contains the string', (f) => {
    expect(hits).toContain(f);
  });
});
