import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';
import { ratio } from './helpers/contrast';

const css = readMainCss();


describe('--color-water', () => {
  const short = /--color-water:\s*#([0-9a-f]{3});/i.exec(css)?.[1];
  const water = short === undefined ? undefined : `#${short.replace(/./g, (d) => d + d)}`;
  it('is a hex colour with WCAG AA text contrast on the dark menu backgrounds', () => {
    expect(water).toMatch(/^#[0-9a-f]{6}$/i);
    for (const bg of ['#000000', '#1b1030']) expect(ratio(water ?? '#0000ff', bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('touch target sizes', () => {
  it('keeps 48 px on touch buttons', () => {
    expect(css).toMatch(/#menu button\.touchBtn \{[^}]*min-height: 48px;/);
  });
});
