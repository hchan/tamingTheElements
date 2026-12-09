// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import {
  ARCADE_CHANGE_ID,
  ARCADE_REMATCH_ID,
  DOWNLOAD_REPLAY_ID,
  MATCH_END_RIBBON_CLASS,
  arcadeResultsView,
} from './arcade-versus-results';
import { faceUrl } from './hero-panel';

const base = { heading: 'Heading', summary: 'Summary', onRematch: vi.fn(), onChange: vi.fn() };

// resultBackdrop fetches the splash index; never touch the network (it printed ECONNREFUSED ::1:3000)
const offline = vi.fn(() => Promise.reject(new Error('offline')));
beforeEach(() => {
  resetSplashIndexCache();
  vi.stubGlobal('fetch', offline);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('arcadeResultsView (direct import)', () => {
  it('builds the page shell in a fixed child order with no ribbon or tone when none is given', () => {
    const page = arcadeResultsView(base);
    expect(page.id).toBe('arcadeResults');
    expect(page.className).toBe('menuPage matchEnd');
    expect(page.dataset['tone']).toBeUndefined();
    expect([...page.children].map((c) => c.className)).toEqual(['matchEndHero', 'heading matchEndWord', 'matchEndStats', 'matchEndSummary', 'matchEndActions']);
    expect(page.querySelector('.matchEndHero')?.children).toHaveLength(0);
    expect(page.querySelector('h1')?.textContent).toBe('Heading');
    expect(page.querySelector('.matchEndSummary')?.textContent).toBe('Summary');
  });

  it('puts the ribbon first and uses the loss ribbon text and icon', () => {
    const page = arcadeResultsView({ ...base, tone: 'loss' });
    expect(page.firstElementChild?.className).toBe(MATCH_END_RIBBON_CLASS);
    expect(page.querySelector(`.${MATCH_END_RIBBON_CLASS}`)?.textContent).toBe('✖You lost');
    const icon = page.querySelector('.matchEndIcon');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(icon?.textContent).toBe('✖');
  });

  it('ignores player unless the tone is win', () => {
    for (const tone of ['loss', 'draw'] as const) {
      const page = arcadeResultsView({ ...base, tone, player: 2 });
      expect(page.dataset['player']).toBeUndefined();
      expect(page.dataset['tone']).toBe(tone);
    }
    expect(arcadeResultsView({ ...base, player: 1 }).querySelector(`.${MATCH_END_RIBBON_CLASS}`)).toBeNull();
  });

  it('renders one list item per stat chip, in order, and an empty list without stats', () => {
    const page = arcadeResultsView({ ...base, stats: ['Rounds 2-0', 'Time 0:30'] });
    expect([...page.querySelectorAll('ul.matchEndStats li')].map((li) => li.textContent)).toEqual(['Rounds 2-0', 'Time 0:30']);
    expect(arcadeResultsView(base).querySelectorAll('.matchEndStats li')).toHaveLength(0);
  });

  it('renders hero cards with a hidden face using faceUrl, the main card first', () => {
    const page = arcadeResultsView({
      ...base,
      tone: 'win',
      winner: { id: 'sindarosa' as CharacterId, name: 'Sindarosa' },
      opponent: { id: 'pax' as CharacterId, name: 'Pax' },
    });
    const cards = [...page.querySelectorAll<HTMLElement>('.matchEndCard')];
    expect(cards.map((c) => c.className)).toEqual(['matchEndCard matchEndMain', 'matchEndCard matchEndSide']);
    const face = cards[0]?.querySelector<HTMLElement>('.matchEndFace');
    expect(face?.className).toBe('heroFace matchEndFace');
    expect(face?.getAttribute('aria-hidden')).toBe('true');
    expect(face?.style.backgroundImage).not.toBe('');
    expect(faceUrl('sindarosa' as CharacterId)).toMatch(/^url\(".+"\)$/);
  });

  it('shows only the opponent card, as a side card, when there is no winner', () => {
    const page = arcadeResultsView({ ...base, opponent: { id: 'pax' as CharacterId, name: 'Pax' } });
    expect(page.querySelectorAll('.matchEndMain')).toHaveLength(0);
    expect(page.querySelector('.matchEndSide .matchEndName')?.textContent).toBe('Pax');
  });

  it('orders actions Rematch, Change fighters, [Download replay], Main Menu with button types and ids', () => {
    const onRematch = vi.fn();
    const onChange = vi.fn();
    const onDownload = vi.fn();
    const page = arcadeResultsView({ ...base, onRematch, onChange, onDownload });
    const actions = page.querySelector('.matchEndActions');
    expect([...(actions?.children ?? [])].map((c) => c.textContent)).toEqual(['Rematch', 'Change fighters', 'Download replay', 'Main Menu']);
    expect([...(actions?.children ?? [])].map((c) => c.id)).toEqual([ARCADE_REMATCH_ID, ARCADE_CHANGE_ID, DOWNLOAD_REPLAY_ID, '']);
    expect(page.querySelector<HTMLButtonElement>('#arcadeRematch')?.type).toBe('button');
    expect(page.querySelector('#arcadeRematch')?.className).toBe('menuButton matchEndCta');
    expect(page.querySelector(`#${ARCADE_CHANGE_ID}`)?.className).toBe('menuButton');
    page.querySelector<HTMLElement>('#arcadeRematch')?.click();
    page.querySelector<HTMLElement>(`#${ARCADE_CHANGE_ID}`)?.click();
    page.querySelector<HTMLElement>(`#${DOWNLOAD_REPLAY_ID}`)?.click();
    expect([onRematch.mock.calls.length, onChange.mock.calls.length, onDownload.mock.calls.length]).toEqual([1, 1, 1]);
    expect(page.querySelector('a.menuButton')?.getAttribute('href')).toBe('#main');
  });
});
