import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

const css = readMainCss();

describe('touch target sizes', () => {
  it('keeps 48 px on touch buttons', () => {
    expect(css).toMatch(/#menu button\.touchBtn \{[^}]*min-height: 48px;/);
  });
});
