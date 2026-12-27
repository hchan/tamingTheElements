import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

// Two looks that a DOM test cannot see: the winner outsizing the loser on the result screen, and the panel behind the two
// World Tour cards without a look of their own. Both live in CSS only.

const matchEnd = readCssNoComments('src/ui/styles/match-end.css');
const tour = readCssNoComments('src/ui/styles/tour-pick.css');

/** The declaration block of the first rule whose whole selector list is `selector`. */
function block(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) throw new Error(`no rule ${selector}`);
  return body;
}

/** `clamp(Apx, Bvh, Cpx)` of the custom property `name`, in px at a viewport `height`. */
function sizeAt(name: string, height: number): number {
  const m = new RegExp(`${name}:\\s*clamp\\((\\d+)px,\\s*(\\d+)vh,\\s*(\\d+)px\\)`).exec(matchEnd);
  if (!m) throw new Error(`no clamp for ${name}`);
  return Math.min(Number(m[3]), Math.max(Number(m[1]), (Number(m[2]) * height) / 100));
}

describe('result screen sizes', () => {
  it.each([600, 720, 1080, 1440])('at %i px high the winner is at least 1.8 times the loser, and a draw sits between', (h) => {
    const victor = sizeAt('--matchEndVictorSize', h);
    const loser = sizeAt('--matchEndLoserSize', h);
    const even = sizeAt('--matchEndEvenSize', h);
    expect(victor).toBeGreaterThanOrEqual(loser * 1.8);
    expect(even).toBeGreaterThan(loser);
    expect(even).toBeLessThan(victor);
  });

  it('the faces and the result art take their size from those properties', () => {
    expect(block(matchEnd, '.matchEndFace')).toContain('width: var(--matchEndEvenSize)');
    expect(block(matchEnd, "#arcadeResults [data-result='victor'] .matchEndFace")).toContain('width: var(--matchEndVictorSize)');
    expect(block(matchEnd, "#arcadeResults [data-result='beaten'] .matchEndFace")).toContain('width: var(--matchEndLoserSize)');
    expect(block(matchEnd, "#arcadeResults [data-result='victor'] .matchEndStill")).toContain('width: var(--matchEndVictorSize) !important');
    expect(block(matchEnd, "#arcadeResults [data-result='beaten'] .matchEndKoStill")).toContain('max-height: var(--matchEndLoserSize) !important');
    // The KO collapse stage is sized inline by its module, so its source is where the property must appear.
    const collapse = readFileSync(resolve(import.meta.dirname, '../../src/game/fx/ko-collapse.ts'), 'utf8');
    expect(collapse).toMatch(/KO_STAGE_SIZE = 'var\(--matchEndLoserSize,/);
    expect(collapse).toContain('width:${KO_STAGE_SIZE};');
  });
});

const PANEL = ':is(.menuPage.tourPanelCard, .menuPage > .tourPanelCard)';

describe('World Tour card panel', () => {
  it('has a solid ground, a frame, and the stage element tile under a scrim', () => {
    const panel = block(tour, `#menu ${PANEL}`);
    expect(panel).toMatch(/background:\s*#[0-9a-f]{6}/);
    expect(panel).toMatch(/border:\s*2px solid/);
    for (const element of ['fire', 'water', 'earth', 'air', 'void']) {
      expect(block(tour, `#menu .tourPanelCard[data-element='${element}']`)).toContain(`/assets/img/tour/${element}.webp`);
    }
  });

  it('a panel inside the page is centred, and its disabled buttons look disabled', () => {
    expect(block(tour, `#menu ${PANEL}`)).toContain('margin-inline: auto');
    expect(tour).toMatch(/#menu \.tourPanelCard button\.menuButton:disabled[^{}]*\{[^}]*opacity:\s*0\.4/);
  });

  it('drops the end-of-match glow from the heading, which showed as a solid bar behind Game over', () => {
    expect(block(tour, '#menu .tourPanelCard h1.heading')).toContain('box-shadow: none');
  });

  it('keeps the long Challenges card on a laptop screen: it starts at the top and its short buttons share one row', () => {
    expect(block(tour, '#menu #tourChallengesCard .tourPanelActions .menuButton:not(.tourPanelCta)')).toContain('flex-basis: 6em');
    expect(tour).toMatch(/@media \(max-height: 820px\)\s*\{\s*#menu #tourChallengesCard\.tourPanelCard\s*\{\s*margin-block-start: 8px;/);
  });

  it('gives the main button its own row, taller and with larger text than the others', () => {
    const main = block(tour, '#menu .tourPanelActions .tourPanelCta');
    const other = block(tour, '#menu .tourPanelActions .menuButton');
    const height = (css: string): number => Number(/min-height:\s*(\d+)px/.exec(css)?.[1]);
    expect(main).toContain('flex-basis: 100%');
    expect(height(main)).toBeGreaterThan(height(other));
    expect(Number(/font-size:\s*([\d.]+)em/.exec(main)?.[1])).toBeGreaterThan(1);
  });
});
