import { describe, expect, it } from 'vitest';
import { BRANCH_RE } from '../../tools/ci/auto-queue-chain-pure';

describe('BRANCH_RE', () => {
  it.each(['wt-a', 'wt-idea-b36', 'wt-x.y_z'])('accepts %s', (name) => {
    expect(BRANCH_RE.test(name)).toBe(true);
  });

  it.each([
    ['wt- (empty name)', 'wt-'],
    ['main (no wt- prefix)', 'main'],
    ['mywt-x (prefix not anchored)', 'mywt-x'],
    ['wt-a/b (slash)', 'wt-a/b'],
    ['wt-a b (space)', 'wt-a b'],
    ['wt-a;rm (shell metachar)', 'wt-a;rm'],
  ])('rejects %s', (_label, name) => {
    expect(BRANCH_RE.test(name)).toBe(false);
  });
});
