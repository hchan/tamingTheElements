import { describe, expect, it } from 'vitest';
import * as look from './hazard-look';
import * as view from './hazard-view';

describe('hazard-view re-exports hazard-look', () => {
  it('every runtime export of hazard-look is the same binding on hazard-view', () => {
    const names = Object.keys(look);
    expect(names.length).toBeGreaterThan(15);
    for (const n of names) expect((view as Record<string, unknown>)[n], n).toBe((look as Record<string, unknown>)[n]);
  });
});
