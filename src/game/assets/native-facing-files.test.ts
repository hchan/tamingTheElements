import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATIVE_FACING } from './native-facing';

/** Heroes with a baked sheet but no cut-in image in the repo (facing audit 2026-12-15); the cut-in facing cannot be judged for them. */
const NO_CUTIN = ['cyclonius', 'echo', 'fiara'];
const img = (dir: string, slug: string): string => `public/assets/img/${dir}/${slug}.png`;

describe('hero native facing files', () => {
  const slugs = Object.keys(NATIVE_FACING);
  it('every declared hero has a baked sheet', () => {
    expect(slugs.filter((s) => !existsSync(img('sheets', s)))).toEqual([]);
  });
  it('every declared hero has a cut-in except the documented absences', () => {
    expect(slugs.filter((s) => !existsSync(img('cutin', s))).sort()).toEqual(NO_CUTIN);
  });
});
