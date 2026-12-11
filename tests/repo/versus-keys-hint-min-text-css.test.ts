import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const src = readFileSync(resolve(root, 'src/game/app/arcade-keys-hint.ts'), 'utf8');
const style = /p\.id = (?:'arcadeKeysHint'|ARCADE_KEYS_HINT_ID);\s*p\.style\.cssText =\s*'([^']*)'/.exec(src)?.[1] ?? '';

describe('local Versus keys hint (#arcadeKeysHint) stays readable on desktop', () => {
  it('has an inline style to check', () => {
    expect(style).not.toBe('');
  });
  it('floors its text at 14 px', () => {
    expect(style).toMatch(/font-size:max\(14px,\s*11px\)/);
  });
  it('sits on a dark translucent plate so it reads over bright arenas', () => {
    expect(style).toMatch(/background:rgba\(10,10,14,\.[6-9]\d*\)/);
    expect(style).toMatch(/padding:\d+px/);
    expect(style).toMatch(/border-radius:\d+px/);
  });
});
