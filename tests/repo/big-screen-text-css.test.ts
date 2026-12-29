import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

// On a 1440p or 4K window the headings and option rows grow, while these parts of the game stayed at their small-window size.
const BIG = '@media (min-width: 2400px) and (min-height: 1200px)';

/** The body of the first `@media` rule whose condition starts with `head` (empty when there is none). */
const media = (css: string, head: string): string => {
  const at = css.indexOf(head);
  return at < 0 ? '' : css.slice(css.indexOf('{', at) + 1, css.indexOf('\n}', at));
};
const rule = (block: string, selector: string): string => {
  const at = block.indexOf(`${selector} {`);
  return at < 0 ? '' : block.slice(at, block.indexOf('}', at));
};
/** A of `property: clamp(Apx, ...)`. */
const floorPx = (body: string, property: string): number => Number(new RegExp(`(?<![-\\w])${property}:\\s*clamp\\((\\d+)px`).exec(body)?.[1]);

describe('text and faces on 1440p and 4K windows', () => {
  it('grows the World Tour stage card past its 17 px', () => {
    const css = readCssNoComments('public/assets/css/tour-stage-fit.css');
    expect(floorPx(rule(media(css, BIG), '#menu #tourStage.tsGrim'), 'font-size')).toBeGreaterThanOrEqual(20);
    // Same specificity as the 17 px rule, so it has to come later.
    expect(css.indexOf(BIG)).toBeGreaterThan(css.indexOf('font-size: clamp(13px, 1.5vh + 3px, 17px)'));
  });

  it.each([
    ['Versus', 'src/ui/styles/main/15-picker-720p.css', '#menu #arcadePick'],
    ['World Tour', 'src/ui/styles/tour-pick.css', '#menu #tourPick'],
  ])('grows the %s picker stage and its faces', (_name, file, id) => {
    const block = media(readCssNoComments(file), BIG);
    expect(floorPx(rule(block, `${id} .vsStage`), 'font-size')).toBeGreaterThanOrEqual(20);
    expect(floorPx(rule(block, `${id} .heroTileFace`), 'width')).toBeGreaterThanOrEqual(72);
  });

  it('widens the World Tour pick card past 1200 px', () => {
    const block = media(readCssNoComments('src/ui/styles/tour-pick.css'), BIG);
    expect(rule(block, '#menu #tourPick')).toMatch(/max-width:\s*min\(96vw,\s*80em\)/);
  });

  it('scales the join-in prompt of a fight, centred, and leaves the one on the results page', () => {
    const css = readCssNoComments('src/ui/styles/join-in.css');
    const fight = rule(media(css, BIG), "#joinIn[data-place='fight']");
    expect(Number(/(?<![-\w])scale:\s*([\d.]+)/.exec(fight)?.[1])).toBeGreaterThanOrEqual(1.5);
    expect(fight).toMatch(/transform-origin:\s*0 0/);
    expect(css).not.toMatch(/data-place='results'\][^{]*\{[^}]*(?<![-\w])scale:/);
  });
});
