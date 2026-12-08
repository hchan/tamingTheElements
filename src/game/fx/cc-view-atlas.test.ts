import { describe, expect, it } from 'vitest';
import * as atlas from './cc-view-atlas';
import * as view from './cc-view';

describe('cc-view re-exports', () => {
  it('re-exports the atlas module names unchanged', () => {
    for (const k of ['ATLAS_KEY', 'CELL', 'ensureAtlas'] as const) expect(view[k]).toBe(atlas[k]);
  });
});
