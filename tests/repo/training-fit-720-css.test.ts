import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/ui/styles/training-layout.css', 'utf8');
const rule = (selector: string): string => css.split(`${selector} {`)[1]?.split('}')[0] ?? '';

// screens-fit-720-1229: under the heading, the Training panel ended at y=775 and Back at y=754 on a 720 px window.
describe('training page fits a 720 px window', () => {
  it('starts the panel at the top of the right column', () => {
    expect(rule('#menu .trainingPage > #trainingPanel')).toMatch(/grid-row:\s*1 \//);
  });

  it('puts Back beside the keys display, not under it', () => {
    expect(rule('#menu .trainingPage > .menuLink')).toMatch(/grid-row:\s*4;/);
    expect(rule('#menu .trainingPage > .heading,\n  #menu .trainingPage > .trainingHint')).toMatch(/grid-column:\s*1 \/ 4;/);
  });

  // training-and-online-fit-leftovers-1229: a full 6-line history made the page about 42 px taller than a 720 px window.
  it('leaves room under the arena for a full input history', () => {
    expect(css).toMatch(/max-height:\s*calc\(100vh - 320px\);/);
    expect(css).toMatch(/> #inputDisplay \{[^}]*grid-row:\s*6;[^}]*line-height:\s*1\.15;/);
  });
});
