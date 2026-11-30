import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

// The hero panel's Practise button must be styled (it was a bare browser button), like the other hero-detail actions.
const css = readMainCss();
const rule = (sel: string): string => {
  const i = css.indexOf(`${sel} {`);
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
};

describe('.heroPractise CSS', () => {
  it('has a base rule with a 44px tap target, solid background and border', () => {
    const base = rule('.heroPractise');
    expect(base).toMatch(/min-height:\s*44px/);
    expect(base).toMatch(/background:\s*#[0-9a-f]{6}/i);
    expect(base).toMatch(/border:\s*2px solid/);
    expect(base).toMatch(/cursor:\s*pointer/);
  });
  it('has hover, active and focus-visible states', () => {
    expect(rule('.heroPractise:hover')).not.toBe('');
    expect(rule('.heroPractise:active')).not.toBe('');
    expect(rule('.heroPractise:focus-visible')).toMatch(/outline:\s*3px/);
  });
});
