// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { CHARACTERS, RACE_SUPERS, getCharacter } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { ELEMENT_ORDER, heroProfile, heroStyle, heroesPerElement } from './hero-info';
import { ALIGNMENT_HINT, heroAbilityList, heroGrid, heroQuirks, heroPanel, heroStatsList, styleBadge, SUPER_DRAIN_QUIRK } from './hero-panel';

// A string variable keeps `node:fs` out of the app tsconfig, which has no Node types.
const fsSpecifier: string = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { existsSync: (p: string) => boolean };

const RACES = CHARACTERS.slice(0, 14)
  .filter((c) => ELEMENT_ORDER.includes(c.element))
  .map((c): CharacterId => c.id);

afterEach(() => {
  document.body.replaceChildren();
});

describe('styleBadge', () => {
  it('shows an icon and the word, so the style is never colour alone', () => {
    const b = styleBadge('ranged', true);
    expect(b.querySelectorAll('svg.heroStyleIcon')).toHaveLength(1);
    expect(b.className).toBe('heroStyle heroStyle-ranged');
    expect(b.textContent).toBe('Ranged');
    expect(styleBadge('melee', true).textContent).toBe('Melee');
  });
  it('the icon-only form carries a title', () => {
    const b = styleBadge('melee', false);
    expect(b.textContent).toBe('');
    expect(b.title).toBe('Melee');
  });
});

describe('ability names', () => {
  it('says the kind after the name, but only once when the ability is named after its kind', () => {
    const names = RACES.flatMap((id) => [...heroAbilityList(heroProfile(id).abilities).querySelectorAll('.heroAbilityName')].map((p) => p.textContent));
    expect(names.some((n) => n.startsWith('Snag '))).toBe(true);
    expect(names.filter((n) => n.includes('(Snag)'))).toEqual([]);
    expect(names.some((n) => n.startsWith('Fireball (Ranged) '))).toBe(true);
  });
});

describe('heroesPerElement / heroStyle', () => {
  it('heroesPerElement is the largest element block, at least three', () => {
    expect(heroesPerElement(RACES)).toBe(3);
    const fire = RACES.filter((id) => getCharacter(id).element === 'fire');
    expect(heroesPerElement([...RACES, ...fire])).toBe(6);
    expect(heroesPerElement([])).toBe(3);
  });
  it('both styles exist among the playable heroes and the profile carries them', () => {
    expect(new Set(RACES.map((id) => heroStyle(id)))).toEqual(new Set(['melee', 'ranged']));
    for (const id of RACES) expect(heroProfile(id).style).toBe(heroStyle(id));
  });
});

describe('Life spread hint', () => {
  const lifeOf = (id: CharacterId): number => getCharacter(id).maxHealth;
  const hintFor = (id: CharacterId): string | undefined => {
    const p = heroPanel(undefined, lifeOf);
    p.show(id);
    return p.node.querySelector('.heroLifeHint')?.textContent ?? undefined;
  };
  it('the highest-Life hero reads high and the lowest reads low', () => {
    const sorted = [...RACES].sort((a, b) => lifeOf(a) - lifeOf(b));
    const low = sorted[0] as CharacterId;
    const high = sorted[sorted.length - 1] as CharacterId;
    expect(lifeOf(high)).toBeGreaterThan(lifeOf(low));
    expect(hintFor(high)).toBe('high');
    expect(hintFor(low)).toBe('low');
  });
});

describe('heroGrid', () => {
  it('every tile names its element and style in text for screen readers', () => {
    const { tiles, order } = heroGrid({ races: RACES });
    expect(tiles).toHaveLength(RACES.length);
    order.forEach((id, i) => {
      expect(tiles[i]?.textContent ?? '').toMatch(
        heroStyle(id) === 'melee' ? /Melee\)/ : /Ranged\)/,
      );
    });
  });

  it('columns follow the heroes per element (3 for the 12 released heroes)', () => {
    const g = heroGrid({ races: RACES });
    expect(g.grid.dataset['cols']).toBe('3');
    expect(g.columns()).toBe(3);
  });
});

describe('heroPanel Alignment explanation', () => {
  it('explains Alignment in visible text and a row title', () => {
    const p = heroPanel();
    p.show(RACES[0] as CharacterId);
    const hint = p.node.querySelector('.heroStatHint');
    expect(hint?.textContent).toBe(ALIGNMENT_HINT);
    expect(p.node.querySelector('.heroStats > p')).toBeNull(); // a <p> directly inside the <dl> fails the axe definition-list rule (nightly 2026-11-27)
    const row = [...p.node.querySelectorAll('.heroStats div')].find((r) => r.querySelector('dt')?.textContent === 'Alignment');
    expect(row?.getAttribute('title')).toBe(ALIGNMENT_HINT);
  });
});

describe('heroPanel trim (MENU-B)', () => {
  it('the kind line has no Run words and the Alignment hint is one short line', () => {
    const p = heroPanel();
    p.show(RACES[0] as CharacterId);
    expect(p.node.querySelector('.heroKind')?.textContent).not.toMatch(/Run (Towards|Away)/);
    expect(ALIGNMENT_HINT.length).toBeLessThanOrEqual(70);
  });
});

describe('heroPanel Details disclosure (MENU-B)', () => {
  it('keeps abilities behind a closed Details, keeps stats visible, and remembers the choice', () => {
    const p = heroPanel();
    p.show(RACES[0] as CharacterId);
    const d = (): HTMLDetailsElement => p.node.querySelector('details.heroDetails') as HTMLDetailsElement;
    expect(d().open).toBe(false);
    expect(d().querySelector('summary')?.textContent).toBe('Details');
    expect(d().querySelectorAll('.heroAbility').length).toBe(3);
    expect(p.node.querySelector('.heroStats')?.closest('details')).toBeNull();
    d().open = true;
    d().dispatchEvent(new Event('toggle'));
    p.show(RACES[1] as CharacterId);
    expect(d().open).toBe(true);
    expect(p.node.textContent).not.toMatch(/Classic|Arcade|ruleset|Capture/);
  });
});

describe('heroPanel Life row', () => {
  it('shows the injected starting life, else the raw data value', () => {
    const id = RACES[0] as CharacterId;
    const life = (p: ReturnType<typeof heroPanel>): string | undefined => {
      p.show(id);
      return [...p.node.querySelectorAll('.heroStats div')].find((r) => r.querySelector('dt')?.textContent === 'Life')?.querySelector('dd')?.textContent ?? undefined;
    };
    expect(life(heroPanel(undefined, () => 286))).toBe('286');
    expect(life(heroPanel())).toBe(String(getCharacter(id).maxHealth));
  });
});

describe('hero panel Quirks chips', () => {
  const chips = (id: CharacterId): string[] => {
    const p = heroPanel();
    p.show(id);
    return [...p.node.querySelectorAll('.heroQuirk')].map((n) => n.textContent);
  };
  it('shows the falloff chip for a Fire Blast hero and the drain chip for Wispera', () => {
    expect(chips('sindarosa' as CharacterId)).toEqual(['Shots fade with distance']);
    expect(chips('wispera' as CharacterId)).toEqual(['Drains health on hit', SUPER_DRAIN_QUIRK]);
  });
  it('shows the super-drain chip exactly for the heroes whose super has drainPm', () => {
    const drainers = Object.entries(RACE_SUPERS).filter(([, s]) => s.drainPm > 0).map(([slug]) => slug).sort();
    expect(drainers).toEqual(['fiara', 'glimmaw', 'umbrel', 'wispera']);
    for (const slug of drainers) expect(chips(slug as CharacterId), slug).toContain(SUPER_DRAIN_QUIRK);
    expect(chips('fiara' as CharacterId)).toEqual([SUPER_DRAIN_QUIRK]);
    expect(chips('cyclonius' as CharacterId)).not.toContain(SUPER_DRAIN_QUIRK);
  });
  it('shows no quirk row for a hero without a quirk', () => {
    const p = heroPanel();
    p.show('rokcore' as CharacterId);
    expect(heroQuirks('rokcore' as CharacterId)).toEqual([]);
    expect(p.node.querySelector('.heroQuirks')).toBeNull();
  });
});

describe('hero panel builders', () => {
  const p = heroProfile(RACES[0] as CharacterId);
  it('heroStatsList has one row per stat and a Life hint', () => {
    const dl = heroStatsList(p.stats, RACES.map((r) => getCharacter(r).maxHealth));
    expect(dl.className).toBe('heroStats');
    expect(dl.children).toHaveLength(p.stats.length);
    expect(dl.querySelectorAll('dd.heroLifeHint')).toHaveLength(1);
  });
  it('heroAbilityList has one item per ability with the Player 2 key title', () => {
    const ul = heroAbilityList(p.abilities);
    expect(ul.querySelectorAll('li.heroAbility')).toHaveLength(p.abilities.length);
    expect(ul.querySelector('.heroKey')?.getAttribute('title')).toMatch(/^Player 2: /);
  });
  it('every ability picture of every hero is a file the game ships (Circus of Slime and Adrenaline showed only a letter)', () => {
    const heroes = CHARACTERS.filter((c) => ELEMENT_ORDER.includes(c.element) && c.id !== 'dummy').map((c) => c.id);
    const missing = heroes.flatMap((r) => [...heroAbilityList(heroProfile(r).abilities).querySelectorAll('.heroAbilityIcon img')]
      .map((img) => `public/${(img.getAttribute('src') ?? '').replace(/^\//, '')}`)
      .filter((file) => !existsSync(file))
      .map((file) => `${r}: ${file}`));
    expect(missing).toEqual([]);
  });
  describe('ability icon image handlers', () => {
    const firstIcon = (): { box: HTMLElement; img: HTMLImageElement } => {
      for (const r of RACES) {
        const ul = heroAbilityList(heroProfile(r).abilities);
        const img = ul.querySelector<HTMLImageElement>('.heroAbilityIcon img');
        if (img?.parentElement) return { box: img.parentElement, img };
      }
      throw new Error('no hero has an ability sprite');
    };
    const sized = (img: HTMLImageElement, w: number, h: number): void => {
      Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true });
      Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true });
    };
    it('a strip (width >= 3x height) gets heroIconStrip on load', () => {
      const { img } = firstIcon();
      sized(img, 300, 100);
      img.dispatchEvent(new Event('load'));
      expect(img.classList.contains('heroIconStrip')).toBe(true);
    });
    it('a square image does not', () => {
      const { img } = firstIcon();
      sized(img, 100, 100);
      img.dispatchEvent(new Event('load'));
      expect(img.classList.contains('heroIconStrip')).toBe(false);
    });
    it('an error removes the img, keeps the mark and the aria-hidden box', () => {
      const { box, img } = firstIcon();
      img.dispatchEvent(new Event('error'));
      expect(box.querySelector('img')).toBeNull();
      expect(img.isConnected).toBe(false);
      expect(box.querySelector('.heroAbilityMark')).not.toBeNull();
      expect(box.getAttribute('aria-hidden')).toBe('true');
    });
  });
});

describe('heroPanel backdrop', () => {
  const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  afterEach(() => { vi.unstubAllGlobals(); resetSplashIndexCache(); });
  it('sets data-splash=hero and --splash-bg after a pick', async () => {
    resetSplashIndexCache();
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ hero: { fire: 'img/splash/hero-fire.webp', water: 'img/splash/hero-water.webp' } }) })));
    const first = RACES[0];
    if (!first) throw new Error('no races');
    const id = RACES.find((r) => getCharacter(r).element === 'fire') ?? first;
    const panel = heroPanel();
    panel.show(id);
    await flush();
    expect(panel.node.dataset['splash']).toBe('hero');
    expect(panel.node.style.getPropertyValue('--splash-bg')).toContain('hero-fire.webp');
  });
  it('falls back to the arena art (never throws) when the index fetch fails', async () => {
    resetSplashIndexCache();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const panel = heroPanel();
    panel.show(RACES[0] ?? (() => { throw new Error('no races'); })());
    await flush();
    expect(panel.node.dataset['splash']).toBe('hero');
    expect(panel.node.style.getPropertyValue('--splash-bg')).toContain('arena-art/arena-');
  });
});

describe('heroPanel Trap row', () => {
  it('shows the element trap name and description on key 3', () => {
    const p = heroPanel();
    const id = RACES[0] as CharacterId;
    p.show(id);
    const row = p.node.querySelector('.heroAbilities .heroTrap');
    const trap = heroProfile(id).trap;
    expect(trap?.name).toBe("Brine Leech");
    expect(row?.querySelector('b')?.textContent).toBe(`Trap: ${String(trap?.name)}`);
    expect(row?.querySelector('.heroKey')?.textContent).toBe('3');
    expect(row?.querySelector('.heroAbilityDesc')?.textContent).toBe(trap?.description);
  });

  it('shows Fiara\'s live signature trap, Ember Flutter', () => {
    const p = heroPanel();
    p.show('fiara' as CharacterId);
    expect(p.node.querySelector('.heroAbilities .heroTrap b')?.textContent).toBe('Trap: Ember Flutter');
  });
});

describe('heroPanel Add-to-team button (keyboard)', () => {
  const addButton = (p: ReturnType<typeof heroPanel>): HTMLButtonElement => {
    const b = p.node.querySelector<HTMLButtonElement>('button.heroAdd');
    if (!b) throw new Error('no Add to team button');
    return b;
  };
  const shown = (onAdd?: () => void): ReturnType<typeof heroPanel> => {
    const p = heroPanel(onAdd);
    p.show(RACES[0] as CharacterId);
    document.body.append(p.node);
    return p;
  };
  it('is a type=button, enabled and in the tab order (a real button, no tabindex=-1)', () => {
    const b = addButton(shown(() => undefined));
    expect(b.tagName).toBe('BUTTON');
    expect(b.type).toBe('button');
    expect(b.disabled).toBe(false);
    expect(b.tabIndex).toBeGreaterThanOrEqual(0);
    expect(b.hidden).toBe(false);
    expect(b.textContent).toBe('Add to team');
  });
  it('takes focus', () => {
    const b = addButton(shown(() => undefined));
    b.focus();
    expect(document.activeElement).toBe(b);
  });
  it('fires onAdd once per click, and a keyboard activation (Enter or Space is a native click) does the same', () => {
    const onAdd = vi.fn();
    const b = addButton(shown(onAdd));
    b.focus();
    b.click();
    expect(onAdd).toHaveBeenCalledTimes(1);
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    b.click(); // what the browser does after Enter on a focused button
    expect(onAdd).toHaveBeenCalledTimes(2);
  });
  it('keeps the same button, and the handler, after show() for another hero and setAction', () => {
    const onAdd = vi.fn();
    const p = shown(onAdd);
    const first = addButton(p);
    p.show(RACES[1] as CharacterId);
    p.setAction('Remove from team');
    const again = addButton(p);
    expect(again).toBe(first);
    expect(again.textContent).toBe('Remove from team');
    again.click();
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
  it('has no button at all when onAdd is omitted, and setAction does not throw', () => {
    const p = shown();
    expect(p.node.querySelector('.heroAdd')).toBeNull();
    expect(() => {
      p.setAction('Remove from team');
    }).not.toThrow();
    expect(p.node.querySelector('.heroAdd')).toBeNull();
  });
  it('never renders an empty Quirks list: a quirk-less hero has none, and any list present has items', () => {
    const noQuirk = CHARACTERS.filter((c) => ELEMENT_ORDER.includes(c.element) && heroQuirks(c.id).length === 0);
    expect(noQuirk.length).toBeGreaterThan(0);
    for (const c of noQuirk) {
      const p = heroPanel(() => undefined);
      p.show(c.id);
      expect(p.node.querySelector('[aria-label="Quirks"]'), c.id).toBeNull();
    }
    for (const id of RACES) {
      const p = heroPanel();
      p.show(id);
      for (const ul of p.node.querySelectorAll('.heroQuirks')) expect(ul.children.length, id).toBeGreaterThan(0);
    }
  });
});
