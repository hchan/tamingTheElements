// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_RANDOM_ID, ARCADE_START_ID, arcadePickView } from './arcade-versus';
import { RACES, change, key, mount, sel } from './arcade-versus-kit';
import { heroLife } from './roster-hero-info';
import { VS_CURSORS_CLASS, VS_FLAGS_CLASS } from './roster-render';
import type { CharacterId } from '@core/index';

afterEach(() => {
  document.body.replaceChildren();
});

const tiles = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.heroTile')];

describe('arcadePickView (DOM)', () => {
  it('the roster sits inside the one scroll region, with the action bar after it (PB1)', () => {
    document.body.append(
      arcadePickView({
        races: ['sindarosa', 'rokcore'] as CharacterId[],
        levels: [{ value: '1', label: 'Level 1' }],
        current: { player: 'sindarosa', enemy: 'rokcore', level: '1', size: '1', mode: 'ai' },
        onStart: vi.fn(),
      }),
    );
    const scroll = document.querySelector('.pickScroll') as HTMLElement;
    expect(scroll.querySelector('.heroTile')).not.toBeNull();
    expect(scroll.nextElementSibling?.classList.contains('vsActions')).toBe(true);
    expect(scroll.contains(document.getElementById(ARCADE_START_ID))).toBe(false);
  });

  it('roster: a tile fills the active slot (next row is aria-current=step), then advances to the next open slot', () => {
    mount(vi.fn(), { size: '2' });
    const list = tiles();
    expect(list).toHaveLength(RACES.length);
    const slots = [...document.querySelectorAll<HTMLButtonElement>('.rosterSlot')];
    expect(slots[0]?.getAttribute('aria-current')).toBe('step');
    list[2]?.click();
    // Tiles are grouped by element (fire before earth), so the order is sindarosa, lavax, rokcore.
    expect(sel('arcadePlayer').value).toBe('rokcore');
    expect(list[2]?.getAttribute('aria-pressed')).toBe('true');
    expect(slots[1]?.getAttribute('aria-current')).toBe('step');
    list[1]?.click();
    expect(sel('arcadePartner').value).toBe('lavax');
  });

  it('a team never holds a hero twice: the keyboard pick of a hero already in another slot moves it', () => {
    mount(vi.fn(), { size: '2' });
    const list = tiles();
    list[2]?.click(); // rokcore into slot 1
    list[1]?.click(); // lavax into slot 2
    document.getElementById('roster-player')?.click(); // slot 1 active; the cursor rests on lavax
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true })); // cursor to rokcore (picked in slot 1)
    document.getElementById('roster-partner')?.click();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    expect(new Set([sel('arcadePlayer').value, sel('arcadePartner').value]).size).toBe(2);
    expect(sel('arcadePartner').value).toBe('rokcore');
    expect(sel('arcadePlayer').value).toBe('lavax');
  });

  it('clicking a picked row removes the hero and the next pick refills the first empty slot', () => {
    mount(vi.fn(), { size: '2' });
    const list = tiles();
    list[2]?.click();
    list[1]?.click();
    document.getElementById('roster-player')?.click(); // later picks move up
    expect([sel('arcadePlayer').value, sel('arcadePartner').value]).toEqual(['lavax', '']);
    list[0]?.click();
    expect(sel('arcadePartner').value).toBe('sindarosa');
  });

  it('a picked hero carries a P1 chip with its slot number, as text', () => {
    mount();
    const flags = (i: number): HTMLElement | null =>
      tiles()[i]?.querySelector(`.${VS_FLAGS_CLASS}`) ?? null;
    expect(flags(0)?.hidden).toBe(true);
    tiles()[2]?.click();
    expect(flags(2)?.hidden).toBe(false);
    expect(flags(2)?.textContent).toContain('You 1');
  });

  it('a tile with a pick chip does not repeat "You" in its cursor chip', () => {
    mount();
    const tile = tiles()[2];
    tile?.click();
    expect(tile?.querySelector(`.${VS_FLAGS_CLASS}`)?.textContent).toContain('You 1');
    expect(tile?.querySelector(`.${VS_CURSORS_CLASS}`)?.textContent).toBe('');
  });

  it('WASD moves keyboard focus to the cursor tile and announces hero and element; focusing a tile sets the cursor', () => {
    mount();
    const list = tiles();
    key('KeyD');
    const cur = list.findIndex((t) => t.classList.contains('vsCursor1'));
    expect(document.activeElement).toBe(list[cur]);
    expect(document.querySelector('[role=status]')?.textContent).toMatch(/\((fire|water|air|earth)\)/);
    const other = list.findIndex((_, i) => i !== cur);
    list[other]?.focus();
    expect(list[other]?.classList.contains('vsCursor1')).toBe(true);
  });

  it('the card marked aria-current is the hero the details panel shows, also after hover and keys', () => {
    mount();
    const list = tiles();
    const shown = (): string => document.querySelector('.heroPanel .heroName')?.textContent ?? '';
    const marked = (): HTMLButtonElement[] => list.filter((t) => t.getAttribute('aria-current') === 'true');
    const agree = (): void => {
      expect(marked()).toHaveLength(1);
      expect(shown()).not.toBe('');
      expect(marked()[0]?.textContent).toContain(shown());
    };
    agree();
    expect(marked()[0]?.classList.contains('vsCursor1')).toBe(true);
    const other = list.find((t) => t.getAttribute('aria-current') !== 'true');
    other?.dispatchEvent(new Event('pointerenter'));
    agree();
    expect(marked()[0]).toBe(other);
    key('KeyD');
    agree();
    expect(marked()[0]?.classList.contains('vsCursor1')).toBe(true);
  });

  it('hover only previews: the cursor ring stays on one tile, and a click on the hovered tile picks it', () => {
    mount();
    const list = tiles();
    const ringed = (): HTMLButtonElement[] => list.filter((t) => t.classList.contains('vsCursor1'));
    const cursorTile = ringed()[0];
    expect(ringed()).toHaveLength(1);
    const other = list.find((t) => t !== cursorTile);
    other?.dispatchEvent(new Event('pointerenter'));
    // The preview (aria-current, details panel) moved to the hovered tile; the cursor ring did not.
    expect(other?.getAttribute('aria-current')).toBe('true');
    expect(ringed()).toEqual([cursorTile]);
    expect(other?.classList.contains('vsCursor1')).toBe(false);
    expect(other?.getAttribute('aria-pressed')).not.toBe('true');
    other?.click();
    expect(other?.getAttribute('aria-pressed')).toBe('true');
    expect(ringed()).toHaveLength(1);
  });

  it('Space on a focused stack row picks from the cursor and does not remove the hero', () => {
    mount();
    tiles()[2]?.click();
    expect(sel('arcadePlayer').value).toBe('rokcore');
    const row = document.getElementById('roster-player') as HTMLButtonElement;
    row.focus();
    row.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true }));
    expect(sel('arcadePlayer').value).toBe('rokcore');
  });

  it('DOM order is stack 1, grid, panel, stack 2; the player group is "Your heroes"; the cursor chip says You', () => {
    mount();
    const stage = document.querySelector('.vsStage') as HTMLElement;
    const kids = [...stage.children].map((k) => (k.classList.contains('teamStack') ? 'stack' : k.classList.contains('heroGrid') ? 'grid' : 'other'));
    expect(kids.slice(0, 2)).toEqual(['stack', 'grid']);
    expect(stage.children[3]?.classList.contains('teamStack')).toBe(true);
    expect(stage.querySelector('.vsSide1')?.getAttribute('aria-label')).toContain('Your heroes');
    expect(stage.querySelector('.vsSide2')?.getAttribute('aria-label')).toContain('Computer heroes');
    expect(stage.querySelector(`.vsCursor1 .${VS_CURSORS_CLASS}`)?.textContent).toBe('You');
  });

  it('local mode: both players pick at once with their own keys, ready up and fight', () => {
    const onStart = vi.fn();
    mount(onStart, { size: '1' });
    change(sel('arcadeMode'), 'local');
    change(sel('arcadeSize'), '1');
    const names = [...document.querySelectorAll('.heroTileName')].map((n) => n.textContent);
    const at = (n: string): number => names.indexOf(n);
    key('KeyD');
    key('Space');
    const p1 = sel('arcadePlayer').value;
    expect(p1).not.toBe('sindarosa');
    key('KeyL');
    key('KeyU');
    expect(sel('arcadeEnemy').value).not.toBe('');
    expect(at('Sindarosa')).toBeGreaterThanOrEqual(0);
    key('Space');
    expect(onStart).not.toHaveBeenCalled();
    key('KeyU');
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('Q pops the last pick and Delete on a picked row removes it', () => {
    mount();
    change(sel('arcadeMode'), 'local');
    const list = tiles();
    list[0]?.click();
    list[1]?.click();
    list[2]?.click();
    expect([sel('arcadePlayer').value, sel('arcadePartner').value, sel('arcadePartner2').value]).toEqual([
      'sindarosa', 'lavax', 'rokcore',
    ]);
    key('KeyQ');
    expect(sel('arcadePartner2').value).toBe('');
    document.getElementById('roster-partner')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    expect(sel('arcadePartner').value).toBe('');
    expect(document.getElementById(ARCADE_START_ID)?.hasAttribute('disabled')).toBe(true);
  });

  it('the Random button picks one hero for the aimed team', () => {
    mount(vi.fn(), { size: '1' });
    const before = sel('arcadePlayer').value;
    document.getElementById(ARCADE_RANDOM_ID)?.click();
    expect(sel('arcadePlayer').value).not.toBe('');
    expect(before).toBe('sindarosa');
  });

  it('the AI level row only shows against the computer', () => {
    mount();
    const row = sel('arcadeLevel').closest<HTMLElement>('.settingsOption');
    expect(row?.style.display).toBe('');
    change(sel('arcadeMode'), 'local');
    expect(row?.style.display).toBe('none');
  });

  it('roster hides the hero pulldowns from the Tab order after a microtask', async () => {
    mount();
    await Promise.resolve();
    expect(sel('arcadePlayer').tabIndex).toBe(-1);
    expect(sel('arcadePlayer').closest('.settingsOption')?.classList.contains('srOnly')).toBe(true);
    expect(sel('arcadeLevel').closest('.settingsOption')?.classList.contains('srOnly')).toBe(false);
  });

  it('the hidden hero pulldowns are aria-hidden (the grid is the control); the level pulldown is not', async () => {
    mount();
    await Promise.resolve();
    expect(sel('arcadePlayer').closest('.settingsOption')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(sel('arcadeLevel').closest('.settingsOption')?.hasAttribute('aria-hidden')).toBe(false);
  });
});

describe('the computer card in a tag team fight', () => {
  const HERO = 'rokcore' as CharacterId;
  const cardHp = (): string => (document.querySelector('#roster-enemy .tsStats')?.textContent ?? '').split(' · ')[0] ?? '';

  it('shows the HP its hero starts the fight with at every team size, not the 1v1 HP', () => {
    mount(vi.fn(), { size: '1' });
    expect(new Set([1, 2, 3].map((n) => heroLife(HERO, n))).size).toBe(3);
    for (const n of [1, 2, 3, 1]) {
      change(sel('arcadeSize'), String(n));
      expect(cardHp()).toBe(`HP ${String(heroLife(HERO, n))}`);
    }
  });
});
