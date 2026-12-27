import { describe, expect, it } from 'vitest';
import { PORTRAIT_Y } from '../../src/game/hud/hud-math';
import { readCssNoComments } from './css-source';

const base = readCssNoComments('src/ui/styles/main/01-base.css');
const matchEnd = readCssNoComments('src/ui/styles/match-end.css');

// Both seen in real-game screenshots (hud-corner-overlaps-1227).
describe('fullscreen button and the older HUD portrait', () => {
  const rule = /(?:^|\n)#fullscreenToggle \{([^}]*)\}/.exec(base)?.[1] ?? '';
  const top = Number(/top:\s*max\((\d+)px/.exec(rule)?.[1]);
  const height = Number(/min-height:\s*(\d+)px/.exec(rule)?.[1]);
  // The frame starts 3 logical px above the portrait and its 2 px ring 1 px above that.
  const frameTop = PORTRAIT_Y - 4;

  it('keeps the button at 44 px or more', () => {
    expect(height).toBeGreaterThanOrEqual(44);
  });

  it.each([1024, 1280, 1366, 1920])('starts the portrait frame under the button on a %i px wide canvas', (width) => {
    expect(frameTop * (width / 1280)).toBeGreaterThanOrEqual(top + height);
  });
});

describe('join-in box on the results page', () => {
  // The box is absolute at left 2%: without a positioned panel that is 2% of the window, across the panel's left edge.
  it('is placed inside the results panel on desktop', () => {
    const desktop = /@media \(min-width: 481px\) and \(min-height: 481px\) \{([\s\S]*?)\n\}/.exec(matchEnd)?.[1] ?? '';
    const panel = /#arcadeResults\.matchEnd \{([^}]*)\}/.exec(desktop)?.[1] ?? '';
    expect(panel).toMatch(/position:\s*relative;/);
  });
});
