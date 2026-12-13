import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { ORIGINAL_CUTIN_HEROES } from '../../src/game/fx/cutin-gate';
import { repoRoot as root } from './helpers/repo-root';

const line17 = readFileSync(resolve(root, 'docs/REPO-MAP.md'), 'utf8').split('\n')[16] ?? '';

describe('REPO-MAP tools/assets row matches the KO and cut-in wiring', () => {
  it('does not claim the original cut-ins are undrawn while the gate lists heroes', () => {
    expect(ORIGINAL_CUTIN_HEROES.size).toBeGreaterThan(0);
    expect(line17).not.toContain('not drawn until');
  });

  it('mentions ko-still.ts, which draws the KO stills', () => {
    expect(existsSync(resolve(root, 'src/game/fx/ko-still.ts'))).toBe(true);
    expect(line17).toContain('ko-still.ts');
    expect(line17).not.toContain('not yet wired to the scene');
  });

  it('only calls heroes parked or without KO art when they have no KO png', () => {
    const named = [...line17.matchAll(/((?:[A-Z][a-z]+, )*[A-Z][a-z]+(?: and [A-Z][a-z]+)?) (?:parked|\(no KO art\))/g)]
      .flatMap((m) => (m[1] ?? '').split(/, | and /))
      .map((h) => h.toLowerCase());
    expect(named.length).toBeGreaterThan(0);
    for (const hero of named) {
      expect(existsSync(resolve(root, `public/assets/img/ko/${hero}_ko.png`)), `${hero} has a KO png`).toBe(false);
    }
  });
});
