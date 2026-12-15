// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { ARCADE_RANDOM_ID, ARCADE_START_ID, arcadeResultsView } from './arcade-versus';
import { mount } from './arcade-versus-kit';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID, DOWNLOAD_REPLAY_ID, MATCH_END_RIBBON_CLASS } from './arcade-versus-results';
import type { CharacterId } from '@core/index';

// resultBackdrop fetches the splash index; never touch the network (it printed ECONNREFUSED ::1:3000)
const offline = vi.fn(() => Promise.reject(new Error('offline')));
beforeEach(() => {
  resetSplashIndexCache();
  vi.stubGlobal('fetch', offline);
});
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('arcadeResultsView (DOM)', () => {
  it('renders heading, summary, wired buttons and a Main Menu link; Download only when recorded', () => {
    const calls: string[] = [];
    const page = arcadeResultsView({
      heading: 'You win',
      summary: 'Won in 30s',
      onRematch: () => calls.push('r'),
      onChange: () => calls.push('c'),
    });
    document.body.append(page);
    expect(page.querySelector('h1')?.textContent).toBe('You win');
    expect(page.querySelector('p')?.textContent).toBe('Won in 30s');
    document.getElementById(ARCADE_REMATCH_ID)?.click();
    document.getElementById(ARCADE_CHANGE_ID)?.click();
    expect(calls).toEqual(['r', 'c']);
    expect(document.getElementById(DOWNLOAD_REPLAY_ID)).toBeNull();
    expect(page.querySelector('a')?.getAttribute('href')).toBe('#main');
    const withDl = arcadeResultsView({
      heading: 'h',
      summary: 's',
      onRematch: vi.fn(),
      onChange: vi.fn(),
      onDownload: () => {
        calls.push('d');
      },
    });
    document.body.append(withDl);
    withDl.querySelector<HTMLElement>(`#${DOWNLOAD_REPLAY_ID}`)?.click();
    expect(calls.at(-1)).toBe('d');
  });

  it('shows the winner portrait, name and stat chips, with Rematch as the primary button', () => {
    const page = arcadeResultsView({
      heading: 'Victory!',
      summary: 's',
      winner: { id: 'sindarosa' as CharacterId, name: 'Sindarosa' },
      stats: ['Rounds 2-0'],
      onRematch: vi.fn(),
      onChange: vi.fn(),
    });
    expect(page.querySelector('.matchEndName')?.textContent).toBe('Sindarosa');
    expect(page.querySelector('.matchEndFace')).not.toBeNull();
    expect(page.querySelector('.matchEndStats')?.textContent).toBe('Rounds 2-0');
    expect(page.querySelector(`#${ARCADE_REMATCH_ID}`)?.className).toContain('matchEndCta');
  });

  it('shows both heroes: the opponent smaller after the main hero, equal on a draw', () => {
    const base = {
      heading: 'Defeat',
      summary: 's',
      winner: { id: 'sindarosa' as CharacterId, name: 'Sindarosa' },
      opponent: { id: 'pax' as CharacterId, name: 'Pax' },
      onRematch: vi.fn(),
      onChange: vi.fn(),
    };
    const loss = arcadeResultsView({ ...base, tone: 'loss' });
    expect([...loss.querySelectorAll('.matchEndName')].map((n) => n.textContent)).toEqual(['Sindarosa', 'Pax']);
    expect(loss.querySelectorAll('.matchEndSide')).toHaveLength(1);
    expect(loss.dataset['tone']).toBe('loss');
    const draw = arcadeResultsView({ ...base, heading: 'Draw', tone: 'draw' });
    expect(draw.querySelectorAll('.matchEndMain')).toHaveLength(2);
    expect(draw.querySelectorAll('.matchEndSide')).toHaveLength(0);
  });

  it('names the winning player in local play and gives a draw its own neutral ribbon', () => {
    const base = { heading: 'h', summary: 's', onRematch: vi.fn(), onChange: vi.fn() };
    const p2 = arcadeResultsView({ ...base, tone: 'win', player: 2 });
    expect(p2.querySelector(`.${MATCH_END_RIBBON_CLASS}`)?.textContent).toBe('◆P2 Winner');
    expect(p2.dataset['player']).toBe('2');
    expect(arcadeResultsView({ ...base, tone: 'win', player: 1 }).querySelector(`.${MATCH_END_RIBBON_CLASS}`)?.textContent).toBe('★P1 Winner');
    expect(arcadeResultsView({ ...base, tone: 'win' }).querySelector(`.${MATCH_END_RIBBON_CLASS}`)?.textContent).toBe('★Winner');
    const draw = arcadeResultsView({ ...base, tone: 'draw' });
    expect(draw.querySelector(`.${MATCH_END_RIBBON_CLASS}`)?.textContent).toBe('≡No winner');
    expect(draw.dataset['player']).toBeUndefined();
  });
});

describe('replay download failure status', () => {
  const base = { heading: 'h', summary: 's', onRematch: vi.fn(), onChange: vi.fn() };
  const flush = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  it('announces a rejected download politely and clears it on the next click', async () => {
    let fail = true;
    const page = arcadeResultsView({ ...base, onDownload: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve()) });
    document.body.append(page);
    const status = page.querySelector<HTMLElement>('.matchEndDownloadStatus');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.textContent).toBe('');
    const btn = document.getElementById(DOWNLOAD_REPLAY_ID);
    btn?.click();
    await flush();
    expect(status?.textContent).toBe('Download failed. Try again.');
    fail = false;
    btn?.click();
    expect(status?.textContent).toBe('');
    await flush();
    expect(status?.textContent).toBe('');
  });
  it('has no status or button without onDownload, and tolerates a sync handler', () => {
    expect(arcadeResultsView(base).querySelector('.matchEndDownloadStatus')).toBeNull();
    const page = arcadeResultsView({ ...base, onDownload: () => undefined });
    page.querySelector<HTMLElement>(`#${DOWNLOAD_REPLAY_ID}`)?.click();
    expect(page.querySelector('.matchEndDownloadStatus')?.textContent).toBe('');
  });
});

describe('Jump to Fight', () => {
  it('is the first control of the form and moves focus to Fight, or to Random while Fight is disabled', () => {
    const page = mount();
    const jump = page.querySelector<HTMLButtonElement>('.vsJumpFight');
    expect(jump?.textContent).toBe('Jump to Fight');
    expect(page.querySelector('form')?.querySelector('button, select, input, a')).toBe(jump);
    const start = document.getElementById(ARCADE_START_ID) as HTMLButtonElement;
    start.disabled = false;
    jump?.click();
    expect(document.activeElement).toBe(start);
    start.disabled = true;
    jump?.click();
    expect(document.activeElement?.id).toBe(ARCADE_RANDOM_ID);
  });
});

describe('arcade a11y', () => {
  it('names the results stats list and action group', () => {
    const page = arcadeResultsView({ heading: 'h', summary: 's', stats: ['Rounds 2-0'], onRematch: () => undefined, onChange: () => undefined });
    expect(page.querySelector('ul.matchEndStats')?.getAttribute('aria-label')).toBe('Match stats');
    const g = page.querySelector('.matchEndActions');
    expect(g?.getAttribute('role')).toBe('group');
    expect(g?.getAttribute('aria-label')).toBe('Match actions');
  });
});
