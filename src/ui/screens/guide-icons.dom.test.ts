// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, iconSvg } from './guide-icons';

describe('iconSvg', () => {
  it('builds a decorative 24x24 SVG carrying the guideIcon class', () => {
    const svg = iconSvg('dash');
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toBe('guideIcon');
  });

  it('draws exactly one non-empty path for every known icon name', () => {
    for (const name of ICON_NAMES) {
      const paths = iconSvg(name).querySelectorAll('path');
      expect(paths, name).toHaveLength(1);
      expect(paths[0]?.getAttribute('d'), name).toMatch(/^M/);
    }
  });

  it('falls back to an empty path for an unknown name instead of throwing', () => {
    const svg = iconSvg('no-such-icon');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe('');
  });

  it('treats prototype keys as unknown names', () => {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      expect(iconSvg(name).querySelector('path')?.getAttribute('d'), name).toBe('');
    }
  });

  it('returns a fresh element on each call', () => {
    expect(iconSvg('sun')).not.toBe(iconSvg('sun'));
  });
});
