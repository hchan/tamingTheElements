import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';
import { ratio } from './helpers/contrast';
const css = readCssNoComments('src/ui/styles/team-stack.css');


describe('World Tour / Versus suggested stack rows are easy to read (a11y review #8, #12)', () => {
  const m = /\.tsSuggested \.tsName,\s*\.teamStack \.tsSuggested \.tsStats \{([^}]*)\}/.exec(css);
  const color = /color:\s*(#[0-9a-f]{6})/i.exec(m?.[1] ?? '')?.[1] ?? '';
  it('suggested name and stats keep 7:1 on the darkest and the highlighted row background', () => {
    expect(color).not.toBe('');
    expect(ratio(color, '#1c1826')).toBeGreaterThanOrEqual(7);
    expect(ratio(color, '#3a2f22')).toBeGreaterThanOrEqual(7);
  });
  it('suggested text is not dimmed by opacity', () => {
    expect(m?.[1]).toMatch(/opacity:\s*1/);
  });
});
