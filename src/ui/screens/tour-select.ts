import { getCharacter, type CharacterId } from '@core/index';
import { el } from '../dom';
import { elementBackdrop } from './select-backdrop';

/**
 * The grim select-screen dressing of the Tour stage card (WP tour-select-screen-redesign), its own lazy chunk. The plain card from
 * `tourCardView` is shown at once (every word and test hook stays); this adds the painted stage panel, the opponent portraits and the
 * icon pips, and loads `assets/css/tour-select.css`, which turns the stage list into a strip of painted tiles with a stamp on cleared
 * stages, a silhouette on locked ones and an animated frame on the current one. Icons are decorative (`aria-hidden`): the words stay.
 */

const base = (): string => import.meta.env.BASE_URL;

function loadCss(): void {
  if (document.getElementById('tourSelectCss')) return;
  const link = el('link');
  link.id = 'tourSelectCss';
  link.rel = 'stylesheet';
  link.href = `${base()}assets/css/tour-select.css`;
  document.head.append(link);
}

/** The painted portrait of a hero as a CSS `url(...)`: the same art for every Tour card face (foes and own team). */
export const portraitUrl = (id: CharacterId): string =>
  `url("${base()}assets/img/map/${encodeURIComponent(getCharacter(id).sprite)}Large.png")`;

/**
 * A Tour face: the painted portrait over the element's painted stage tile (assets/img/tour), instead of a flat tinted pool (QA r47 #10).
 * Two background layers, portrait first, so the tile shows through the portrait's transparent edges (sizes in tour-select.css).
 */
export const faceBackground = (id: CharacterId): string =>
  `${portraitUrl(id)}, url("${base()}assets/img/tour/${getCharacter(id).element}.webp")`;

const pips = (kind: string, on: number, total: number): HTMLElement => {
  const s = el('span', `tsPips ${kind}`);
  s.setAttribute('aria-hidden', 'true');
  s.title = `${kind === 'tsLevel' ? 'Level' : 'Continues'}: ${String(on)} of ${String(total)}`;
  for (let i = 0; i < total; i++) s.append(el('i', i < on ? 'on' : undefined));
  return s;
};

/** Decorates the stage card in place: panel with the stage's lines, the roster portraits, difficulty and continue icons. */
export function enhanceStage(
  card: HTMLElement,
  stage: { readonly location: string; readonly aiLevel: string; readonly opponents: readonly CharacterId[] },
  continuesLeft: number,
  continuesMax: number,
  label: (id: CharacterId) => string,
  /** The player's own heroes, lead first: shown as a small "Your team" strip (omitted: no strip). */
  team: readonly CharacterId[] = [],
): void {
  loadCss();
  card.classList.add('tsGrim');
  elementBackdrop(card, stage.location);
  const lines = Array.from(card.querySelectorAll(':scope > p'));
  const panel = el('section', 'tsPanel');
  panel.dataset.element = stage.location;
  const roster = el('div', 'tsRoster');
  roster.setAttribute('aria-hidden', 'true');
  for (const id of stage.opponents) {
    const fig = el('figure', 'tsFoe');
    // One style for every face: the painted portrait (Large), never the 80 px baked strip scaled up (it looked blurry beside the painted ones).
    const img = el('span', 'tsFace heroFace tsPainted');
    img.dataset.element = getCharacter(id).element;
    img.style.backgroundImage = faceBackground(id);
    // The Void keeps its own violet swirl plate (tour-select.css `.tsVoid`).
    if (getCharacter(id).element === 'void') img.classList.add('tsVoid');
    fig.append(img, el('figcaption', undefined, label(id)));
    roster.append(fig);
  }
  const mine = team.length > 0 ? el('div', 'tsTeam') : undefined;
  if (mine) {
    mine.setAttribute('aria-hidden', 'true');
    mine.append(el('span', 'tsTeamLabel', 'Your team'));
    team.forEach((id, i) => {
      const fig = el('figure', i === 0 ? 'tsFoe tsMine tsLead' : 'tsFoe tsMine');
      const face = el('span', 'tsFace heroFace tsPainted');
      face.dataset.element = getCharacter(id).element;
      face.style.backgroundImage = faceBackground(id);
      fig.append(face, el('figcaption', undefined, label(id)));
      mine.append(fig);
    });
  }
  const at = (key: string, i: number): Element | undefined => lines.find((l) => (l as HTMLElement).dataset['fact'] === key) ?? lines[i];
  at('difficulty', 2)?.append(' ', pips('tsLevel', stage.aiLevel === 'easy' ? 1 : stage.aiLevel === 'normal' ? 2 : 3, 3));
  at('continues', 3)?.append(' ', pips('tsLives', continuesLeft, continuesMax));
  const info = el('div', 'tsInfo');
  info.append(...lines);
  if (mine) info.append(mine);
  panel.append(roster, info);
  const map = card.querySelector('#tourMap');
  if (map) map.before(panel);
  else card.querySelector('h1')?.after(panel);
}
