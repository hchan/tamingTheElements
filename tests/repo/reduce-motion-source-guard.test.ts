import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const NEEDLE = 'prefers-reduced-motion';

/** path -> why the string may appear. Code sites must combine getPrefs().reduceMotion with the OS query. */
const ALLOW: Record<string, string> = {
  'src/game/platform/a11y/prefs.ts': 'the prefs module (reads the OS query once)',
  'src/game/app/main.ts': 'OS media-query change listener feeding the prefs module',
  'src/game/app/tutorial.ts': 'combines getPrefs().reduceMotion with the OS query',
  'src/game/scenes/Arena.ts': 'combines getPrefs().reduceMotion with the OS query',
  'src/game/scenes/Cinematic.ts': 'combines getPrefs().reduceMotion with the OS query',
  'src/core/save/v1.ts': 'comment only',
  'src/ui/screens/portal-fx.ts': 'comment only',
};

function walk(dir: string, out: string[]): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.ts') && !p.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

describe('reduce-motion source guard', () => {
  const hits = walk('src', []).filter((f) => readFileSync(f, 'utf8').includes(NEEDLE));

  it('no src .ts file reads the OS reduce-motion query outside the allowlist', () => {
    expect(hits.filter((f) => !(f in ALLOW))).toEqual([]);
  });

  it.each(Object.keys(ALLOW))('allowlist entry %s still contains the string', (f) => {
    expect(hits).toContain(f);
  });
});
