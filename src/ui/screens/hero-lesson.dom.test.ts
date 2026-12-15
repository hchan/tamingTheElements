// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { isHeroLessonDone } from '../../game/platform/hero-lesson-done';
import { lessonsFor } from './ability-lessons';
import { DEFAULT_BINDINGS, rebind, setBindings } from '../../game/platform/input/bindings';
import { HERO_TILE_DONE_CLASS, heroLessonBlock } from './hero-lesson';
import { heroGrid, heroPanel } from './hero-panel';
import { heroProfile } from './hero-info';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
});

const FIARA = CHARACTERS.find((c) => lessonsFor(c.id).some(Boolean))?.id as CharacterId;

describe('heroLessonBlock', () => {
  it('is a closed details with one row per lesson, each with a Try tip', () => {
    const b = heroLessonBlock(FIARA);
    expect(b?.tagName).toBe('DETAILS');
    expect(b?.hasAttribute('open')).toBe(false);
    expect(b?.querySelector('summary')?.textContent).toMatch(/^Learn this hero/);
    const rows = b?.querySelectorAll('.heroLessonRow') ?? [];
    expect(rows.length).toBe(lessonsFor(FIARA).filter(Boolean).length);
    for (const r of rows) expect(r.querySelector('.heroLessonTip')?.textContent).toMatch(/^Try: ./);
  });
  it('shows a Watch line only for lessons that carry a counter', () => {
    const hero = CHARACTERS.find((c) => lessonsFor(c.id).some((l) => l?.counter))?.id as CharacterId;
    const withCounter = lessonsFor(hero).filter((l) => l?.counter);
    expect(withCounter.length).toBeGreaterThan(0);
    const rows = [...(heroLessonBlock(hero)?.querySelectorAll('.heroLessonRow') ?? [])];
    const watched = rows.filter((r) => r.querySelector('.heroLessonCounter'));
    expect(watched.length).toBe(withCounter.length);
    expect(watched[0]?.querySelector('.heroLessonCounter')?.textContent).toBe(`Watch: ${withCounter[0]?.counter ?? ''}`);
    expect(rows.length).toBeGreaterThan(watched.length);
  });
  it('shows the live key and pad prompt for each ability box, following rebinds', () => {
    const heads = (): string[] => [...(heroLessonBlock(FIARA)?.querySelectorAll('.heroLessonName') ?? [])].map((h) => h.textContent);
    expect(heads()[0]).toContain('(1 / A)');
    setBindings(rebind(DEFAULT_BINDINGS, 'slot1', ['KeyJ']));
    expect(heads()[0]).toContain('(J / A)');
  });
  it('the hero panel shows it after the abilities', () => {
    const p = heroPanel();
    document.body.append(p.node);
    p.show(FIARA);
    expect(p.node.querySelector('.heroAbilities + .heroLesson')).not.toBeNull();
  });
  it('shows a Done chip only after the lesson was opened, and keeps it', () => {
    const b = heroLessonBlock(FIARA) as HTMLDetailsElement;
    document.body.append(b);
    const chip = (): HTMLElement | null => b.querySelector('.heroLessonDone');
    expect(chip()?.hidden).toBe(true);
    b.open = true;
    b.dispatchEvent(new Event('toggle'));
    expect(chip()?.hidden).toBe(false);
    expect(isHeroLessonDone(FIARA)).toBe(true);
    const again = heroLessonBlock(FIARA);
    expect(again?.querySelector<HTMLElement>('.heroLessonDone')?.hidden).toBe(false);
  });
  it('never uses retired player words', () => {
    for (const c of CHARACTERS) {
      const t = heroLessonBlock(c.id)?.textContent ?? '';
      expect(t).not.toMatch(/Classic|Arcade|ruleset|Capture/);
    }
  });
  it('the hero grid tile shows a Done chip with text for a done lesson, also when it is opened later', () => {
    const g = heroGrid({ races: [FIARA] });
    document.body.append(g.grid);
    const tile = g.tiles[0] as HTMLElement;
    expect(tile.querySelector(`.${HERO_TILE_DONE_CLASS}`)).toBeNull();
    const b = heroLessonBlock(FIARA) as HTMLDetailsElement;
    document.body.append(b);
    b.open = true;
    b.dispatchEvent(new Event('toggle'));
    expect(tile.querySelector(`.${HERO_TILE_DONE_CLASS}`)?.textContent).toBe('Done');
    document.body.replaceChildren();
    const g2 = heroGrid({ races: [FIARA] });
    expect(g2.tiles[0]?.querySelector(`.${HERO_TILE_DONE_CLASS}`)?.textContent).toBe('Done');
  });
  it('the Practise button opens the hero drill route', () => {
    const b = heroLessonBlock(FIARA) as HTMLDetailsElement;
    document.body.append(b);
    const btn = b.querySelector<HTMLButtonElement>('.heroPractise');
    expect(btn?.textContent).toBe('Practise');
    expect(btn?.getAttribute('aria-label')).toBe(`Practise ${heroProfile(FIARA).name}`);
    btn?.click();
    expect(window.location.hash).toBe(`#tutorial?hero=${FIARA}`);
  });
});
