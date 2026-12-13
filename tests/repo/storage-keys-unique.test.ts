import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const VALUE = String.raw`'((?:tte\.|Taming the Elements\.)[^']*)'`;
const SIMPLE = new RegExp(String.raw`^\s*(?:export )?const ([A-Za-z_0-9]+)(?::\s*string)?\s*=\s*${VALUE}`, 'gm');
const OBJECT = /^\s*(?:export )?const ([A-Za-z_0-9]+)\s*=\s*\{([^}]*)\}/gm;
const ENTRY = new RegExp(String.raw`([A-Za-z_0-9]+)\s*:\s*${VALUE}`, 'g');

/** Names allowed to repeat another name's value, with the reason. */
export const ALLOWED_COPIES: Record<string, string> = {
  // CARD_WAIT_KEYS in first-run-hint.ts mirrors the banner-lane keys on purpose (pinned by
  // first-run-hint-cut.dom.test.ts) so the first-run card does not import the HUD module.
  'CARD_WAIT_KEYS.cut': 'mirror of CUT_KEY',
  'CARD_WAIT_KEYS.tagCall': 'mirror of TAG_CALL_KEY',
  'CARD_WAIT_KEYS.banner': 'mirror of BANNER_KEY',
  // keys-moved-note.ts reads the first-run flag without importing first-run-hint.ts (the menu entry avoids the sim barrel); a test pins equality.
  FIRST_RUN_FLAG: 'mirror of FIRST_RUN_KEY',
};

export function collectKeys(src: string): Array<{ name: string; value: string }> {
  const out: Array<{ name: string; value: string }> = [];
  for (const [, name = '', value = ''] of src.matchAll(SIMPLE)) out.push({ name, value });
  for (const [, owner = '', body = ''] of src.matchAll(OBJECT)) {
    for (const [, prop = '', value = ''] of body.matchAll(ENTRY)) out.push({ name: `${owner}.${prop}`, value });
  }
  return out;
}

function sourceFiles(): string[] {
  return execFileSync('git', ['ls-files', 'src'], { encoding: 'utf8', timeout: 30_000 })
    .split('\n')
    .filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f) && !f.startsWith('src/core/'));
}

function allKeys(): Array<{ file: string; name: string; value: string }> {
  return sourceFiles().flatMap((file) => collectKeys(readFileSync(file, 'utf8')).map((k) => ({ file, ...k })));
}

describe('storage keys are unique', () => {
  it('collector finds at least 15 keys (self-check)', () => {
    expect(allKeys().length).toBeGreaterThanOrEqual(15);
  });

  it('collector handles simple, typed and object forms', () => {
    const got = collectKeys(
      "const A = 'tte.a';\nexport const B: string = 'Taming the Elements.b';\nexport const C = { x: 'tte.c', y: 'tte.d' } as const;",
    );
    expect(got.map((k) => k.name)).toEqual(['A', 'B', 'C.x', 'C.y']);
  });

  it('no two differently named constants hold the same value (outside the allowlist)', () => {
    const byValue = new Map<string, string[]>();
    for (const k of allKeys()) {
      if (k.name in ALLOWED_COPIES) continue;
      byValue.set(k.value, [...(byValue.get(k.value) ?? []), `${k.name} (${k.file})`]);
    }
    const dupes = [...byValue].filter(([, names]) => names.length > 1);
    expect(dupes).toEqual([]);
  });

  it('every allowlisted copy still exists and duplicates a real key', () => {
    const keys = allKeys();
    for (const name of Object.keys(ALLOWED_COPIES)) {
      const hit = keys.find((k) => k.name === name);
      expect(hit, `${name} no longer exists: drop it from ALLOWED_COPIES`).toBeDefined();
      const others = keys.filter((k) => k.value === hit?.value && k.name !== name);
      expect(others.length, `${name} no longer copies another key`).toBeGreaterThan(0);
    }
  });
});
