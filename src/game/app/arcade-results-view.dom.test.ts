// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import type { ArcadeResult } from './arcade-setup';
import { loadResultFx, resultsScreenView } from './arcade-results-view';

// Moved from tests/e2e/victory-still.spec.ts (e2e-trophy-move-backward-victory-1223): the e2e played a real two-round fight to reach the
// results screen and then asserted which still replaces which card and how many requests it cost. The sim side (who wins) is the
// sim's; this pins the render path from a finished ArcadeResult to the DOM, with the real results view and the real lazy fx chunks.

const id = (s: string): CharacterId => s as CharacterId;
/** `knockout` defaults to true: the loser's side was wiped out, the only ending that may show knockout art. */
const result = (outcome: ArcadeResult['outcome'], player: string, enemy: string, knockout = true): ArcadeResult => ({
  outcome,
  pick: { player: id(player), enemy: id(enemy), level: 'hard' },
  ...(knockout && outcome !== 'draw' ? { knockout: true } : {}),
});

const made: HTMLImageElement[] = [];
const requests = (part: string): HTMLImageElement[] => made.filter((i) => i.src.includes(part));

/** Shows the results screen and runs the result fx; images only exist once the fx module asks for them. */
async function show(r: ArcadeResult): Promise<{ root: HTMLElement; before: number }> {
  const root = resultsScreenView(r, () => undefined, () => undefined);
  document.body.append(root);
  const before = made.length; // e2e `requestsBefore`: nothing is fetched before the results screen shows
  loadResultFx(root, r);
  await vi.dynamicImportSettled();
  return { root, before };
}
const load = (img: HTMLImageElement | undefined): void => { img?.onload?.(new Event('load')); };

beforeEach(() => {
  made.length = 0;
  window.history.replaceState(null, '', '/?ff=roster24');
  class Rec extends window.Image {
    constructor() { super(); made.push(this); }
  }
  vi.stubGlobal('Image', Rec);
});
afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });

describe('victory still on the results screen', () => {
  it.each(['glimmaw', 'umbrel', 'curomo', 'hyalia'])('%s wins: one victory request, the still (data-hero) replaces the winner portrait', async (hero) => {
    const { root, before } = await show(result('win', hero, 'fiara'));
    expect(before).toBe(0);
    expect(requests('/assets/img/victory/')).toHaveLength(1);
    expect(requests('/assets/img/victory/')[0]?.src).toContain(`${hero}_victory.png`);
    expect(root.querySelector('.matchEndStill')).toBeNull(); // swapped only once the image has loaded
    load(requests('/assets/img/victory/')[0]);
    const still = root.querySelector<HTMLElement>('.matchEndMain .matchEndStill');
    expect(still?.dataset['hero']).toBe(hero);
    expect(root.querySelector('.matchEndMain .matchEndFace')).toBeNull();
    expect(still?.style.cssText).toMatch(/max-height/); // hyalia results fit: a still is capped by height, never pushes the buttons off a 720p fold
  });

  // The original heroes with a still are released: they need no flag, unlike an unreleased appended hero.
  it.each(['curomo', 'ishimi', 'sindarosa', 'morblass', 'wispera', 'glimmaw'])('%s wins on a page with no flag: the victory still still shows', async (hero) => {
    window.history.replaceState(null, '', '/');
    const { root } = await show(result('win', hero, 'fiara'));
    expect(requests('/assets/img/victory/')).toHaveLength(1);
    load(requests('/assets/img/victory/')[0]);
    expect(root.querySelector<HTMLElement>('.matchEndMain .matchEndStill')?.dataset['hero']).toBe(hero);
  });

  it.each(['curomo', 'ishimi', 'sindarosa', 'morblass', 'wispera'])('%s loses or draws on a page with no flag: no victory still', async (hero) => {
    window.history.replaceState(null, '', '/');
    await show(result('lose', hero, 'fiara'));
    await show(result('draw', hero, 'fiara'));
    expect(requests('/assets/img/victory/')).toHaveLength(0);
  });

  it('keeps the portrait when the image never loads, and fetches nothing for a hero without a still', async () => {
    const a = await show(result('win', 'glimmaw', 'fiara'));
    expect(a.root.querySelector('.matchEndMain .matchEndFace')).not.toBeNull();
    expect(a.root.querySelector('.matchEndStill')).toBeNull();
    made.length = 0;
    await show(result('win', 'fiara', 'fiara'));
    expect(requests('/assets/img/victory/')).toHaveLength(0);
  });
});

describe('KO still on the results screen', () => {
  it.each(['umbrel', 'nykra', 'sindarosa', 'hyalia'])('%s loses: one KO request, the still (data-hero) replaces the side card portrait', async (hero) => {
    const { root, before } = await show(result('win', 'fiara', hero));
    expect(before).toBe(0);
    expect(requests('/assets/img/ko/')).toHaveLength(1);
    load(requests('/assets/img/ko/')[0]);
    expect(root.querySelector<HTMLElement>('.matchEndSide .matchEndKoStill')?.dataset['hero']).toBe(hero);
    expect(root.querySelector('.matchEndSide .matchEndFace')).toBeNull();
    expect(root.querySelector('.matchEndMain .matchEndKoStill')).toBeNull();
  });

  // The four original heroes are released: they need no flag, unlike an unreleased appended hero.
  it.each(['sindarosa', 'curomo', 'pax', 'treenoc'])('%s loses on a page with no flag: the KO still still shows', async (hero) => {
    window.history.replaceState(null, '', '/');
    const { root } = await show(result('win', 'fiara', hero));
    expect(requests('/assets/img/ko/')).toHaveLength(1);
    load(requests('/assets/img/ko/')[0]);
    expect(root.querySelector<HTMLElement>('.matchEndSide .matchEndKoStill')?.dataset['hero']).toBe(hero);
  });

  it('a player loss vs the AI puts the KO still on the main card', async () => {
    const { root } = await show(result('lose', 'hyalia', 'fiara'));
    load(requests('/assets/img/ko/')[0]);
    expect(root.querySelector<HTMLElement>('.matchEndMain .matchEndKoStill')?.dataset['hero']).toBe('hyalia');
  });
});

describe('KO collapse on the results screen', () => {
  it('rokcore loses: its Large portrait collapses (data-hero) in place of the plain face', async () => {
    const { root } = await show(result('win', 'fiara', 'rokcore'));
    const imgs = requests('/assets/img/map/rokcoreLarge.png');
    expect(imgs).toHaveLength(1);
    load(imgs[0]);
    expect(root.querySelector<HTMLElement>('.matchEndSide .matchEndKoCollapse')?.dataset['hero']).toBe('rokcore');
  });

  it('fiara loses: the plain loser face stays, no collapse and no still is fetched', async () => {
    const { root } = await show(result('win', 'glimmaw', 'fiara'));
    expect(requests('/assets/img/ko/')).toHaveLength(0);
    expect(requests('/assets/img/map/')).toHaveLength(0);
    expect(root.querySelector('.matchEndSide .matchEndFace')).not.toBeNull();
    expect(root.querySelector('.matchEndKoCollapse')).toBeNull();
  });
});

describe('a loser who was not knocked out (time over, giving up, the computer conceding)', () => {
  const team = (r: ArcadeResult): ArcadeResult => ({ ...r, pick: { ...r.pick, partner: id('pax') }, heroes: [] });
  it.each<[string, ArcadeResult, string]>([
    ['1v1, the player wins', result('win', 'fiara', 'umbrel', false), '.matchEndSide'],
    ['1v1, the player loses', result('lose', 'rokcore', 'fiara', false), '.matchEndMain'],
    ['a team match the player wins', team(result('win', 'fiara', 'rokcore', false)), '.matchEndSide'],
    ['a team match the player loses', team(result('lose', 'umbrel', 'fiara', false)), '.matchEndMain'],
  ])('%s: the plain face stays and no knockout art is fetched', async (_name, r, card) => {
    const { root } = await show(r);
    for (const img of made) load(img);
    expect(requests('/assets/img/ko/')).toHaveLength(0);
    expect(requests('/assets/img/map/')).toHaveLength(0);
    expect(root.querySelector(`${card} .matchEndFace`)).not.toBeNull();
    expect(root.querySelector('.matchEndKoStill, .matchEndKoCollapse, .matchEndKo')).toBeNull();
  });
});
