// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { levelFromXp, newEmptyState, scaledMaxHealth, type SaveV2 } from '@core/menu-index';
import { characterDetails, characterDetailsScreen } from './character-details';
import type { Screen } from './screen';

const save = (chapter: number, names: string[]): SaveV2 => ({
  ...newEmptyState(),
  chapter,
  garrison: names.map((characterName, i) => ({
    id: `h${String(i)}`,
    experience: 10 * (i + 1),
    characterName,
  })),
});

let current: { screen: Screen; host: HTMLElement } | null = null;
afterEach(() => {
  current?.screen.unmount();
  current?.host.remove();
  current = null;
});

async function mount(s: SaveV2 | null, param: string | null): Promise<HTMLElement> {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = characterDetailsScreen({ load: () => Promise.resolve(s) })(param);
  screen.mount(host);
  await Promise.resolve();
  current = { screen, host };
  return host;
}

const lines = (root: Element, sel: string): string[] =>
  [...root.querySelectorAll(sel)].map((e) => e.textContent);

describe('character details screen in the DOM', () => {
  it('renders name, portrait, stats and relations for the chosen hero', async () => {
    const host = await mount(save(1, ['Aqua', 'Fiara']), 'h1');
    expect(host.querySelector('h1')?.textContent).toBe('Fiara');
    expect(lines(host, '.characterStats div')).toEqual([
      `Level ${String(levelFromXp(20))}`,
      'XP 20',
      'Element: fire',
      'Alignment: good',
      // The player side of a garrison battle has its health divided by the save's difficulty.
      `Health: ${String(Math.round(scaledMaxHealth(130, levelFromXp(20)) / newEmptyState().difficulty))}`,
      'Speed: 7',
    ]);
    expect(host.querySelector('.characterStats .element-fire')?.textContent).toBe('Element: fire');
    expect(lines(host, '.characterRelations div')).toEqual([
      'Strong against: air',
      'Weak against: water',
    ]);
    const portrait = host.querySelector<HTMLElement>('.detailAvatar');
    expect(portrait?.getAttribute('aria-hidden')).toBe('true');
    expect(portrait?.style.backgroundImage).toContain('assets/img/map/fiara.png');
    expect(host.querySelector('p.raceDescription')?.textContent).toContain('A cousin of phoenixes');
  });

  it('takes the difficulty from the save', async () => {
    const host = await mount({ ...save(1, ['Fiara']), difficulty: 1 }, 'h0');
    expect(lines(host, '.characterStats div')).toContain(`Health: ${String(scaledMaxHealth(130, levelFromXp(10)))}`);
  });

  it('lists one box per ability with its name heading and stat lines, as plain text', async () => {
    const s = save(1, ['Fiara']);
    const host = await mount(s, 'h0');
    const v = characterDetails({ id: 'h0', characterName: 'Fiara', experience: 10 }, 1);
    const boxes = [...host.querySelectorAll('.characterAbility')];
    expect(boxes.length).toBe(v?.abilities.length);
    expect(boxes.length).toBe(2);
    boxes.forEach((b, i) => {
      expect(b.querySelector('h2')?.textContent).toBe(v?.abilities[i]?.name);
      expect(lines(b, 'div')).toEqual(v?.abilities[i]?.lines);
    });
    expect(host.querySelector('.characterAbility *')).not.toBeNull();
    expect(host.innerHTML).not.toMatch(/<script/i);
  });

  it('shows the Snag ability only after chapter 1 (the chapter comes from the save)', async () => {
    const count = async (chapter: number): Promise<number> =>
      (await mount(save(chapter, ['Fiara']), 'h0')).querySelectorAll('.characterAbility').length;
    const c1 = await count(1);
    current?.screen.unmount();
    const c2 = await count(2);
    expect(c2).toBe(c1 + 1);
  });

  it('says "Unknown character" with a Back link for a missing id, a missing save, no id or an unknown name', async () => {
    const cases: [SaveV2 | null, string | null][] = [
      [save(1, ['Fiara']), 'nope'],
      [null, 'h0'],
      [save(1, ['Fiara']), null],
      [save(1, ['NotAHero']), 'h0'],
    ];
    for (const [s, p] of cases) {
      const host = await mount(s, p);
      expect(host.querySelector('h1')?.textContent).toBe('Unknown character');
      expect(host.querySelector('.characterStats')).toBeNull();
      expect(host.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
      current?.screen.unmount();
      host.remove();
    }
  });

  it('shows a load error with Retry and Back, not "Unknown character", when the load rejects', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    let calls = 0;
    const screen = characterDetailsScreen({
      load: () => (++calls === 1 ? Promise.reject(new Error('idb down')) : Promise.resolve(save(1, ['Fiara']))),
    })('h0');
    screen.mount(host);
    current = { screen, host };
    await vi.waitFor(() => { expect(host.textContent).toContain('Could not load your heroes. Try again.'); });
    expect(host.textContent).not.toContain('Unknown character');
    const retry = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Retry');
    expect(retry?.textContent).toBe('Retry');
    expect(host.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
    retry?.click();
    await Promise.resolve();
    expect(host.querySelector('h1')?.textContent).toBe('Fiara');
    expect(host.textContent).not.toContain('Could not load');
  });

  it('never leaves the keyboard on the page body: after loading, after Retry and after a second failure', async () => {
    // The router looks for the heading at mount, before the save has loaded, so the screen has to.
    let calls = 0;
    const host = document.createElement('div');
    document.body.append(host);
    const screen = characterDetailsScreen({
      load: () => (++calls < 3 ? Promise.reject(new Error('idb down')) : Promise.resolve(save(1, ['Fiara']))),
    })('h0');
    screen.mount(host);
    current = { screen, host };
    const tick = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const retry = (): HTMLButtonElement | null => host.querySelector('button');
    await tick();
    expect(document.activeElement).toBe(retry());
    retry()?.click();
    await tick();
    expect(document.activeElement).toBe(retry());
    retry()?.click();
    await tick();
    expect(document.activeElement).toBe(host.querySelector('h1'));
  });

  it('keeps the Back link to the garrison on a found hero and removes the page on unmount', async () => {
    const host = await mount(save(1, ['Terra']), 'h0');
    expect(host.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
    current?.screen.unmount();
    expect(host.querySelector('.menuPage')).toBeNull();
  });

  it('draws nothing when the load resolves after unmount', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    let done: (v: SaveV2 | null) => void = () => undefined;
    const screen = characterDetailsScreen({ load: () => new Promise((r) => { done = r; }) })('h0');
    screen.mount(host);
    screen.unmount();
    done(save(1, ['Aqua']));
    await Promise.resolve();
    expect(host.querySelector('h1')).toBeNull();
    host.remove();
  });

  it('shows the hero from an async load with an empty local-storage mirror', async () => {
    localStorage.clear();
    const host = await mount(save(1, ['Fiara']), 'h0');
    expect(host.querySelector('h1')?.textContent).toBe('Fiara');
  });
});
