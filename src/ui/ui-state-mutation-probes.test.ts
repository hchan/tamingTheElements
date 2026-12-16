import { describe, expect, it } from 'vitest';
import { shouldClickLinkOnSpace } from './keyboard';
import { resolveRoute } from './router';
import { nextCursor } from './screens/roster-cursor';
import { showMenuVersionStamp } from './version';

// Cases found missing by mutation probing (ideas/done/mutation-probe-ui-state-1216.md).
describe('ui state helper mutation probes', () => {
  it('menu version stamp needs DEV to be exactly true', () => {
    expect(showMenuVersionStamp({ DEV: '1', MODE: 'production' })).toBe(false);
    expect(showMenuVersionStamp({ DEV: 1, MODE: 'production' })).toBe(false);
  });
  it('nextCursor: a vertical step onto row 0 or off the end of a partial last row', () => {
    expect(nextCursor(3, 7, 3, 0, -1)).toBe(0);
    expect(nextCursor(6, 7, 3, 0, 0)).toBe(6);
    expect(nextCursor(3, 7, 3, 0, 1)).toBe(6);
    expect(nextCursor(4, 7, 3, 0, 1)).toBe(4);
  });
  it('nextCursor: any horizontal move clamps, even with a vertical part', () => {
    expect(nextCursor(1, 7, 3, -1, -1)).toBe(0);
    expect(nextCursor(1, 7, 3, -2, 0)).toBe(0);
  });
  it('the legacy Spacebar key name also clicks a link', () => {
    expect(shouldClickLinkOnSpace({ key: 'Spacebar', defaultPrevented: false, targetTag: 'A', hasHref: true })).toBe(true);
  });
  it('route ids longer than 64 characters go to the main menu; 64 is accepted', () => {
    expect(resolveRoute(`#race_${'a'.repeat(64)}`).name).toBe('race');
    expect(resolveRoute(`#race_${'a'.repeat(65)}`).name).toBe('main');
  });
  it('only tutorial? carries a query; tutorialx is unknown', () => {
    expect(resolveRoute('#tutorial?hero=x').name).toBe('tutorial');
    expect(resolveRoute('#tutorialx').name).toBe('main');
  });
});
