// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { tourCardView, tourPickView, tourSplashView, tourStageChip, TOUR_INTRO } from './tour';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];

describe('tourCardView', () => {
  const card = (over: Partial<Parameters<typeof tourCardView>[0]> = {}): HTMLElement =>
    tourCardView({
      id: 'tourX',
      heading: 'Stage 2 of 9',
      lines: ['one', 'two'],
      actions: [],
      ...over,
    });

  it('renders the id, one h1, one paragraph per line and a Main Menu link by default', () => {
    const page = card();
    expect(page.id).toBe('tourX');
    expect(page.querySelector('h1')?.textContent).toBe('Stage 2 of 9');
    expect([...page.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['one', 'two']);
    const link = page.querySelector('a');
    expect(link?.textContent).toBe('Main Menu');
    expect(link?.getAttribute('href')).toBe('#main');
  });

  it('renders a rows fact as key chips and a value fact as text', () => {
    const page = card({
      facts: [
        { key: 'location', label: 'Location', value: 'Fire' },
        { key: 'controls', label: 'Controls', rows: [[{ keys: ['W', 'A'], action: 'Move', note: '(or arrows)' }, { keys: ['1'], action: 'Strike' }], [{ keys: ['7'], action: 'Dash' }]] },
      ],
    });
    expect(page.querySelector('[data-fact="location"] .tourFactValue')?.textContent).toBe('Fire');
    const c = page.querySelector('[data-fact="controls"]');
    expect(c?.classList.contains('tourKeys')).toBe(true);
    expect(c?.querySelectorAll('.tourKeyRow')).toHaveLength(2);
    expect([...(c?.querySelectorAll('.tourKey kbd') ?? [])].map((k) => k.textContent)).toEqual(['W', 'A', '1', '7']);
    expect(c?.textContent).toMatch(/^Controls:/);
    expect(c?.textContent).toContain('Move');
    expect(c?.textContent).toContain('Dash');
    expect(c?.querySelector('.tourKeyNote')?.textContent).toBe('(or arrows)');
  });

  // Keys "9" and "0" set side by side were read as "90" (unpictured-screens-1227).
  it('keeps the keys of one chip apart in the text', () => {
    const page = card({ facts: [{ key: 'controls', label: 'Controls', rows: [[{ keys: ['9', '0'], action: 'Tag' }]] }] });
    expect(page.querySelector('.tourKey')?.textContent).toBe('9 0 Tag');
  });

  it('omits the Main Menu link when menu is false', () => {
    expect(card({ menu: false }).querySelector('a')).toBeNull();
  });

  it('puts the extra element between the paragraphs and the buttons', () => {
    const extra = document.createElement('section');
    extra.id = 'mapExtra';
    const page = card({ extra, actions: [{ id: 'go', label: 'Fight', onClick: () => undefined }] });
    const order = [...page.children].map((c) => c.id || c.tagName.toLowerCase());
    expect(order).toEqual(['h1', 'p', 'p', 'mapExtra', 'div']);
  });

  it('wires each action; a disabled action stays in the page but does not fire', () => {
    const go = vi.fn();
    const cont = vi.fn();
    const page = card({
      actions: [
        { id: 'tourFight', label: 'Fight', onClick: go },
        { id: 'tourContinue', label: 'Continue (0 left)', disabled: true, onClick: cont },
      ],
    });
    document.body.append(page);
    const fight = document.getElementById('tourFight') as HTMLButtonElement;
    const dead = document.getElementById('tourContinue') as HTMLButtonElement;
    expect(fight.type).toBe('button');
    expect(fight.disabled).toBe(false);
    expect(dead.disabled).toBe(true);
    expect(dead.textContent).toBe('Continue (0 left)');
    fight.click();
    dead.click();
    expect(go).toHaveBeenCalledTimes(1);
    expect(cont).not.toHaveBeenCalled();
  });
});

describe('tourSplashView', () => {
  it('shows the stage, both sides in words next to their glyph, VS and the skip hint', () => {
    const glyphs: string[] = [];
    const page = tourSplashView(
      'Stage 1 of 9',
      { who: 'You', name: 'Fiara (fire)', element: 'fire', id: 'fiara' as CharacterId },
      { who: 'Opponent', name: 'Rokcore (earth)', element: 'earth', id: 'rokcore' as CharacterId },
      (e) => {
        glyphs.push(e);
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.dataset['element'] = e;
        return s;
      },
      'Earth arena',
    );
    expect(page.id).toBe('tourSplash');
    expect(page.querySelector('h1')?.textContent).toBe('Stage 1 of 9');
    expect(glyphs).toEqual(['fire', 'earth']);
    const text = [...page.querySelectorAll('p')].map((p) => p.textContent);
    expect(text).toEqual([
      'Earth arena',
      'You: Fiara (fire)',
      'Opponent: Rokcore (earth)',
      'Press Enter, Space or tap to skip.',
    ]);
    const faces = [...page.querySelectorAll<HTMLElement>('.heroFace')];
    expect(faces).toHaveLength(2);
    expect(faces[0]?.style.backgroundImage).toContain('fiara');
    expect(faces[1]?.style.backgroundImage).toContain('rokcore');
    expect(page.querySelector('strong')?.textContent).toBe('VS');
    expect(page.querySelectorAll('svg')).toHaveLength(2);
  });
});

describe('tourSplashView bench and tourStageChip', () => {
  const glyph = (e: string): SVGElement => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.dataset['element'] = e;
    return s;
  };
  it('the splash names every hero on both teams', () => {
    const m = (id: string, name: string, element: string): { id: CharacterId; name: string; element: string } => ({ id: id as CharacterId, name, element });
    const page = tourSplashView(
      'Stage 1 of 9',
      { who: 'You', ...m('fiara', 'Fiara (fire)', 'fire'), bench: [m('rokcore', 'Rokcore (earth)', 'earth'), m('curomo', 'Curomo (water)', 'water')] },
      { who: 'Opponent', ...m('cyclonius', 'Cyclonius (air)', 'air'), bench: [m('pax', 'Pax (earth)', 'earth'), m('lavax', 'Lavax (fire)', 'fire')] },
      glyph,
    );
    expect(page.querySelectorAll('.vsName')).toHaveLength(2);
    expect(page.querySelectorAll('.vsBenchName')).toHaveLength(4);
    expect(page.querySelectorAll('svg')).toHaveLength(2);
    expect(page.querySelectorAll('.heroFace')).toHaveLength(6);
    const faces = [...page.querySelectorAll<HTMLElement>('.vsBenchFace')];
    expect(faces.map((f) => /rokcore|curomo|pax|lavax/.exec(f.style.backgroundImage)?.[0])).toEqual(['rokcore', 'curomo', 'pax', 'lavax']);
    // QA r66: every portrait scales smoothly (the strips are not an integer multiple of the face size).
    expect([...page.querySelectorAll<HTMLElement>('.heroFace')].map((f) => f.style.imageRendering)).toEqual(Array<string>(6).fill('auto'));
    expect([...page.querySelectorAll('ul.vsBench')].map((u) => u.getAttribute('aria-label'))).toEqual(['Your teammates', "Opponent's teammates"]);
    expect(page.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('the stage chip states stage and continues in words, pinned bottom-left and click-through', () => {
    const chip = (n: number): HTMLElement => tourStageChip(3, 9, n);
    expect(chip(3).textContent).toBe('Stage 3 of 9 3 continues left');
    expect(chip(1).textContent).toContain('1 continue left');
    expect(chip(0).textContent).toContain('No continues left');
    const c = chip(2);
    expect(c.id).toBe('tourHudStage');
    expect(c.style.position).toBe('absolute');
    expect(c.style.pointerEvents).toBe('none');
  });
});
describe('MENU-D Play intro', () => {
  it('shows one plain line under the heading, short and free of mode words', () => {
    const page = tourPickView({ races: RACES, current: ['sindarosa', 'rokcore', 'lavax'], onStart: vi.fn() });
    expect(page.querySelector('h1')?.textContent).toBe('World Tour');
    const intro = page.querySelector('p.tourIntro')?.textContent ?? '';
    expect(intro).toBe(TOUR_INTRO);
    expect(page.querySelector('p.tourIntro')?.getAttribute('title')).toBe(TOUR_INTRO);
    expect(intro.length).toBeLessThanOrEqual(100);
    expect(intro).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
