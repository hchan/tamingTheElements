import { type CharacterId } from '@core/index';
import { el, statusEl } from '../dom';
import { portraitUrl } from './hero-panel';
import { resultBackdrop } from './select-backdrop';
import '../styles/match-end.css';
import '../styles/match-end-backdrop.css';

/** DOM id of the Rematch button on the Arcade results screen. */
export const ARCADE_REMATCH_ID = 'arcadeRematch';
export const ARCADE_CHANGE_ID = 'arcadeChange';
export const DOWNLOAD_REPLAY_ID = 'downloadReplay';
/** CSS class of the result ribbon (win, loss or draw banner). */
export const MATCH_END_RIBBON_CLASS = 'matchEndRibbon';

export interface ResultsViewOptions {
  readonly heading: string;
  readonly summary: string;
  readonly onRematch: () => void;
  readonly onChange: () => void;
  /** The first hero (portrait and name): the winner, or the player's own hero on a loss or draw. */
  readonly winner?: { readonly id: CharacterId; readonly name: string };
  /** The other side's hero, beside the first. The winner of the two is shown large and the loser small; equal on a draw. */
  readonly opponent?: { readonly id: CharacterId; readonly name: string };
  /** Styles the result word; defaults to the neutral look. */
  readonly tone?: 'win' | 'loss' | 'draw';
  /** Local 2-player Versus: which player won (1 or 2); the ribbon names them and Player 2 gets a distinct icon and frame. */
  readonly player?: 1 | 2;
  /** Short stat chips such as `Rounds 2-0`. */
  readonly stats?: readonly string[];
  /** Present when a replay was recorded. */
  /** May return a promise; a rejection is announced as a failed download. */
  readonly onDownload?: () => Promise<void> | void;
}

export function arcadeResultsView(o: ResultsViewOptions): HTMLElement {
  const page = el('div', 'menuPage matchEnd');
  page.id = 'arcadeResults';
  const hero = el('div', 'matchEndHero');
  const card = (h: { readonly id: CharacterId; readonly name: string }, cls: string): HTMLElement => {
    const c = el('div', `matchEndCard ${cls}`);
    const face = el('span', 'heroFace matchEndFace');
    face.setAttribute('aria-hidden', 'true');
    face.style.backgroundImage = portraitUrl(h.id);
    c.append(face, el('p', 'matchEndName', h.name));
    return c;
  };
  // Main/Side say whose card it is (the result art is swapped by them); data-result says who won, which sets the size.
  // On a loss the first card is the player's own hero, so the other one won. A draw has neither.
  const [first, second] = o.tone === 'draw' ? [] : o.tone === 'loss' ? ['beaten', 'victor'] : ['victor', 'beaten'];
  const add = (h: ResultsViewOptions['winner'], cls: string, result: string | undefined): void => {
    if (!h) return;
    const c = card(h, cls);
    if (result) c.dataset['result'] = result;
    hero.append(c);
  };
  add(o.winner, 'matchEndMain', first);
  add(o.opponent, o.tone === 'draw' ? 'matchEndMain' : 'matchEndSide', second);
  if (o.tone) page.dataset['tone'] = o.tone;
  const stats = el('ul', 'matchEndStats');
  stats.setAttribute('aria-label', 'Match stats');
  for (const t of o.stats ?? []) stats.append(el('li', undefined, t));
  if (o.tone === 'win' && o.player) page.dataset['player'] = String(o.player);
  const ribbon =
    o.tone === 'win' ? (o.player ? `P${String(o.player)} Winner` : 'Winner') : o.tone === 'loss' ? 'You lost' : o.tone === 'draw' ? 'No winner' : null;
  if (ribbon !== null) {
    const r = el('p', MATCH_END_RIBBON_CLASS);
    const icon = o.tone === 'win' ? (o.player === 2 ? '\u25C6' : '\u2605') : o.tone === 'draw' ? '\u2261' : '\u2716';
    const i = el('span', 'matchEndIcon', icon);
    i.setAttribute('aria-hidden', 'true');
    r.append(i, ribbon);
    page.append(r);
  }
  page.append(hero, el('h1', 'heading matchEndWord', o.heading), stats, el('p', 'matchEndSummary', o.summary));
  const button = (id: string, label: string, onClick: () => void, cls = 'menuButton'): HTMLButtonElement => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.id = id;
    b.addEventListener('click', onClick);
    return b;
  };
  const actions = el('div', 'matchEndActions');
  actions.setAttribute('role', 'group');
  actions.setAttribute('aria-label', 'Match actions');
  actions.append(button(ARCADE_REMATCH_ID, 'Rematch', o.onRematch, 'menuButton matchEndCta'), button(ARCADE_CHANGE_ID, 'Change fighters', o.onChange));
  const dl = o.onDownload;
  const dlStatus = dl ? statusEl('p', 'matchEndDownloadStatus') : null;
  if (dl && dlStatus) {
    actions.append(
      button(DOWNLOAD_REPLAY_ID, 'Download replay', () => {
        dlStatus.textContent = '';
        const fail = (): void => {
          dlStatus.textContent = 'Download failed. Try again.';
        };
        try {
          void Promise.resolve(dl()).catch(fail);
        } catch {
          fail();
        }
      }),
    );
  }
  const menu = el('a', 'menuButton', 'Main Menu');
  menu.href = '#main';
  actions.append(menu);
  page.append(actions);
  if (dlStatus) page.append(dlStatus);
  resultBackdrop(page, o.tone, o.winner?.id);
  return page;
}
