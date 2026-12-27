// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MatchReport } from '@core/menu-index';
import { OPPONENT_QUOTES } from './win-quotes';
import {
  RESULT_BANNER_CLASS,
  RESULT_XP_CLASS,
  WIN_QUOTE_CLASS,
  defeatScreen,
  setPendingResult,
  victoryScreen,
} from './results';
import { pressTab } from '../tab-wrap-kit';

const win: MatchReport = {
  winner: 0,
  victory: true,
  xp: {
    characterName: 'Fiara',
    gained: 0,
    before: 5,
    after: 5,
    levelBefore: 1,
    levelAfter: 1,
    leveledUp: false,
  },
  captured: [{ characterName: 'Aqua', experience: 0 }],
  gameCompleted: false,
};

let host: HTMLElement | null = null;
const mount = (s: { mount(c: HTMLElement): void }): HTMLElement => {
  host = document.createElement('div');
  document.body.append(host);
  s.mount(host);
  return host;
};

afterEach(() => {
  setPendingResult(null);
  host?.remove();
  host = null;
});

describe('results screens in the DOM', () => {
  it('Tab stays on the one Continue link (never falls to the BODY stop)', () => {
    const s = defeatScreen();
    const h = mount(s);
    const link = h.querySelector<HTMLElement>('a.menuLink');
    link?.focus();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement).toBe(link);
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement).toBe(link);
    s.unmount();
  });

  it('puts the banner in the page empty and fills it later, so a screen reader reads it out', () => {
    vi.useFakeTimers();
    setPendingResult({ report: win, chapter: 1, objectivesMet: true });
    const banner = mount(victoryScreen()).querySelector(`.${RESULT_BANNER_CLASS}`);
    expect(banner?.getAttribute('role')).toBe('status');
    expect(banner?.textContent).toBe('');
    vi.runAllTimers();
    expect(banner?.textContent).toContain('the Snag ability is unlocked');
    vi.useRealTimers();
  });

  it('victory renders the pending match, capped-XP note, capture and chapter banner', () => {
    vi.useFakeTimers();
    setPendingResult({ report: win, chapter: 1, objectivesMet: true });
    const h = mount(victoryScreen());
    vi.runAllTimers();
    vi.useRealTimers();
    expect(h.querySelector('h1')?.textContent).toBe('Victory!');
    expect(h.querySelector('h1')?.className).toContain('victory');
    expect(h.querySelector<HTMLElement>('.resultAvatar')?.dataset['character']).toBe('Fiara');
    expect(h.querySelector(`.${RESULT_XP_CLASS}`)?.textContent).toContain('max XP');
    expect(h.querySelector(`.${WIN_QUOTE_CLASS}`)?.textContent).toMatch(/^“.+”$/);
    expect(h.querySelector('.resultCaptured')?.textContent).toMatch(/^Aqua Level : \d+$/);
    expect(h.querySelector(`.${RESULT_BANNER_CLASS}`)?.textContent).toContain(
      'the Snag ability is unlocked',
    );
    expect(h.querySelector('a.menuLink')?.getAttribute('href')).toBe('#main');
  });

  it('shows the opponent-keyed win quote when the losing lead hero has a rival line', () => {
    setPendingResult({ report: win, chapter: 1, objectivesMet: false, opponent: 'Curomo' });
    const h = mount(victoryScreen());
    const lines = (OPPONENT_QUOTES['Fiara>Curomo'] ?? []).map((l) => `“${l}”`);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines).toContain(h.querySelector(`.${WIN_QUOTE_CLASS}`)?.textContent);
  });

  it('continues to the garrison when the objectives are not met', () => {
    setPendingResult({ report: win, chapter: 1, objectivesMet: false });
    const h = mount(victoryScreen());
    expect(h.querySelector(`.${RESULT_BANNER_CLASS}`)).toBeNull();
    expect(h.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
  });

  it('victory without a pending result still shows a heading and a way out', () => {
    const h = mount(victoryScreen());
    expect(h.querySelector('h1')?.textContent).toBe('Victory!');
    expect(h.querySelector(`.${RESULT_XP_CLASS}`)).toBeNull();
    expect(h.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
  });

  it('defeat ignores a pending victory and consumes it so it does not leak into the next screen', () => {
    setPendingResult({ report: win, chapter: 1, objectivesMet: true });
    const d = mount(defeatScreen());
    expect(d.querySelector('h1')?.textContent).toBe('You have been defeated...');
    expect(d.querySelector('h1')?.className).toContain('defeat');
    expect(d.querySelector(`.${RESULT_XP_CLASS}`)).toBeNull();
    expect(d.querySelector(`.${WIN_QUOTE_CLASS}`)?.textContent).not.toBe('');
    d.remove();
    const v = mount(victoryScreen());
    expect(v.querySelector(`.${RESULT_XP_CLASS}`)).toBeNull();
  });

  it('labels the page region and announces the objectives banner', () => {
    setPendingResult({ report: win, chapter: 1, objectivesMet: true });
    const h = mount(victoryScreen());
    const page = h.querySelector('.menuPage');
    expect(page?.getAttribute('role')).toBe('region');
    expect(page?.getAttribute('aria-label')).toBe('Victory!');
    expect(h.querySelector(`.${RESULT_BANNER_CLASS}`)?.getAttribute('role')).toBe('status');
  });

  it('victory with no XP record and nothing snagged (save not applied) shows no XP or snag lines and does not throw', () => {
    const empty: MatchReport = { winner: 0, victory: true, xp: null, captured: [], gameCompleted: false };
    setPendingResult({ report: empty, chapter: 1, objectivesMet: false });
    let h: HTMLElement | null = null;
    expect(() => {
      h = mount(victoryScreen());
    }).not.toThrow();
    const page = h as unknown as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toBe('Victory!');
    expect(page.querySelector('.resultAvatar')).toBeNull();
    expect(page.querySelector(`.${RESULT_XP_CLASS}`)).toBeNull();
    expect(page.querySelector('.resultCapturedHeading')).toBeNull();
    expect(page.querySelector('.resultCaptured')).toBeNull();
    expect(page.querySelector(`.${RESULT_BANNER_CLASS}`)).toBeNull();
    expect(page.querySelector(`.${WIN_QUOTE_CLASS}`)?.textContent).toMatch(/^“.+”$/);
    expect(page.querySelector('a.menuLink')?.textContent).toBe('Continue');
    expect(page.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
  });

  it('zero-XP victory with an empty ladder season shows the zero line and no rank row', () => {
    const zero: MatchReport = { ...win, captured: [], xp: { ...(win.xp as NonNullable<MatchReport['xp']>), gained: 0, after: 0 } };
    setPendingResult({ report: zero, chapter: 1, objectivesMet: false, ladder: { season: '', rating: 0 } });
    const h = mount(victoryScreen());
    const lines = [...h.querySelectorAll(`.${RESULT_XP_CLASS}`)].map((n) => n.textContent);
    expect(lines[0]).toContain('XP gained : 0');
    expect(lines[1]).toBe('Current XP : 0');
    expect(h.querySelector('.resultCaptured')).toBeNull();
  });

  it('a lost report on the defeat screen shows the defeat text and only a way back', () => {
    const lost: MatchReport = { winner: 1, victory: false, xp: null, captured: [], gameCompleted: false };
    setPendingResult({ report: lost, chapter: 2, objectivesMet: true });
    const h = mount(defeatScreen());
    expect(h.querySelector('h1')?.textContent).toBe('You have been defeated...');
    expect(h.querySelector(`.${RESULT_BANNER_CLASS}`)).toBeNull();
    expect(h.querySelector('a.menuLink')?.getAttribute('href')).toBe('#garrison');
    expect(h.textContent).not.toMatch(/Classic|Arcade|ruleset|Capture/);
  });

  it('unmount removes the page', () => {
    const s = victoryScreen();
    const h = mount(s);
    s.unmount();
    expect(h.children).toHaveLength(0);
  });
});
