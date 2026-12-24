import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

// The local Versus key hint is hidden on a narrow window (960 px), so it covers nothing there; the keys stay on pause and Help.
// Moved from tests/e2e/arcade-local.spec.ts (e2e-trophy-move-arcade-local-1223).
describe('arcade key hint on a narrow window', () => {
  it('is display: none at 1100 px wide and under', () => {
    expect(readMainCss()).toMatch(/@media \(max-width: 1100px\) \{\s*#arcadeKeysHint \{\s*display: none;/);
  });
});
