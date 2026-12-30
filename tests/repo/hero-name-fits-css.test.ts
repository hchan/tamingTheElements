import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';
const css = readCssNoComments('src/ui/styles/main/08-hero-panel.css');

// At 1024x768 the hero panel is about 175 px: a long name ("Sindarosa") beside the portrait ran out of the panel.
describe('a long hero name stays inside the picker panel', () => {
  it('lets the name block drop below the portrait', () => {
    expect(/\.heroTop\s*\{([^}]*)\}/.exec(css)?.[1]).toMatch(/flex-wrap:\s*wrap/);
  });
  it('drops it only when its longest word does not fit beside the portrait', () => {
    const head = /#menu \.heroTop > \.heroHead\s*\{([^}]*)\}/.exec(css)?.[1];
    expect(head).toMatch(/flex:\s*1 1 0/);
    expect(head).toMatch(/min-width:\s*min-content/);
  });
});
