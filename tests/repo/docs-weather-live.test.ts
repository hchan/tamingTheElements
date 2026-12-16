import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

describe('ARCHITECTURE.md weather line matches WEATHER_EFFECTS_ENABLED', () => {
  const src = readFileSync(join(ROOT, 'src/core/data/arcade.ts'), 'utf8');
  const doc = readFileSync(join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').replace(/\s+/g, ' ');
  it('does not call the live flag default off', () => {
    const live = /export const WEATHER_EFFECTS_ENABLED\s*:\s*boolean\s*=\s*true/.test(src);
    if (live) expect(doc).not.toContain('WEATHER_EFFECTS_ENABLED`, default off');
    expect(src).toMatch(/export const WEATHER_EFFECTS_ENABLED/);
  });
});
