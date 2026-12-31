import { CHARACTERS, RACE_SUPERS, getCharacter, type CharacterId } from '@core/menu-index';
import { applyBackdrop } from '../../game/platform/splash-art';
import { isHeroLessonDone } from '../../game/platform/hero-lesson-done';
import { getBindings, type Bindings } from '../../game/platform/input/bindings';
import { asWritten, el } from '../dom';
import { ELEMENT_MARKS } from '../element-marks';
import { iconSvg } from './guide-icons';
import { heroFacts } from './hero-facts';
import { heroLessonBlock, tileDoneChip } from './hero-lesson';
import { ELEMENT_ORDER, STYLE_WORDS, heroColumns, heroProfile, heroesByElement, heroesPerElement, lifeSpreadHint, type HeroStyle } from './hero-info';
import { followKeys, swapEach } from './follow-save';

/**
 * DOM of the hero select (Marvel vs. Capcom style): the element-grouped portrait grid and the focused-hero panel (large portrait,
 * stats, and each ability with icon, name, key and a plain description generated from the data in `hero-info.ts`). Shared by the
 * Versus picker and the Play team picker. Faces are graded grim with CSS (`.heroFace`, the in-game `hero-grade` look).
 */

const assetUrl = (kind: string, name: string): string => `${import.meta.env.BASE_URL}assets/img/${kind}/${encodeURIComponent(name)}.png`;

/** The portrait source: the hero's map sprite, first frame of the 4-frame strip. */
export const faceUrl = (id: CharacterId): string => `url("${assetUrl('map', heroProfile(id).sprite)}")`;

/** The hero's painted 400 px portrait (the `Large` map sprite): sharp at the sizes the result screen shows. */
export const portraitUrl = (id: CharacterId): string => `url("${assetUrl('map', `${heroProfile(id).sprite}Large`)}")`;

/**
 * The melee / ranged badge: a static SVG icon (crossed blades or a bow) that stands for the style, with the word beside it when
 * `withWord` (the panel) or as screen-reader text only (a tile, where the corner is small). Never colour alone: the icon shape and the
 * word carry the meaning, and the strokes use the text colour so it holds in high contrast.
 */
export function styleBadge(style: HeroStyle, withWord: boolean): HTMLElement {
  const badge = el('span', `heroStyle heroStyle-${style}`);
  const icon = iconSvg(`style-${style}`);
  icon.setAttribute('class', 'heroStyleIcon');
  badge.append(icon);
  if (withWord) badge.append(el('span', 'heroStyleWord', STYLE_WORDS[style]));
  else badge.title = STYLE_WORDS[style];
  return badge;
}

/** What the Run key does for each style (a ranged hero runs away from the foe, a melee hero runs towards it). */
/** Plain explanation for the Alignment stat (qa-r11): it is story flavour, not a fighting number. */
export const ALIGNMENT_HINT = 'Alignment is story only: it does not change Life or Speed.';

const RUN_WORDS:Readonly<Record<HeroStyle, string>> = { melee: '(Run Towards)', ranged: '(Run Away)' };

/** Short per-ability quirks (a chip each), keyed by ability id; shown so players learn them. Kept to data the menu barrel exports. */
const ABILITY_QUIRKS: Readonly<Record<string, string>> = {
  'fire-blast': 'Shots fade with distance',
  'steal-health': 'Drains health on hit',
};

/** Chip for a hero whose super drains health (`drainPm` above 0 in `RACE_SUPERS`). */
export const SUPER_DRAIN_QUIRK = 'Super drains health';

/** The quirk chips of a hero, in ability order; empty when its kit has none. */
export function heroQuirks(id: CharacterId): string[] {
  const chips = getCharacter(id).abilities.flatMap((a) => ABILITY_QUIRKS[a] ?? []);
  if ((RACE_SUPERS[id]?.drainPm ?? 0) > 0) chips.push(SUPER_DRAIN_QUIRK);
  return chips;
}

export interface HeroPanel {
  readonly node: HTMLElement;
  show: (id: CharacterId) => void;
  /** Relabels the action button ("Add to team" or "Remove from team"), which is only there when `onAdd` was given. */
  setAction: (label: string) => void;
}

/** Ability pictures that sit beside `img/fx/`, not in it (their own icon file, not an effect strip). */
const OUTSIDE_FX: ReadonlySet<string> = new Set(['circusOfSlimeIcon', 'adrenaline']);

/** An ability icon: the effect sprite's first frame, or the kind mark when the sprite is missing. */
function abilityIcon(mark: string, sprite: string | undefined): HTMLElement {
  const box = el('span', 'heroAbilityIcon');
  box.setAttribute('aria-hidden', 'true');
  box.append(el('span', 'heroAbilityMark', mark));
  if (sprite) {
    const img = el('img');
    img.alt = '';
    img.src = OUTSIDE_FX.has(sprite) ? `${import.meta.env.BASE_URL}assets/img/${sprite}.png` : assetUrl('fx', sprite);
    img.addEventListener('load', () => {
      // Wide strips are frames side by side: show the first, not the whole strip squeezed in.
      if (img.naturalWidth >= img.naturalHeight * 3) img.classList.add('heroIconStrip');
    });
    img.addEventListener('error', () => {
      img.remove();
    });
    box.append(img);
  }
  return box;
}

type HeroProfileData = ReturnType<typeof heroProfile>;

/** The `<dl class="heroStats">`: one row per stat, the Life row with its spread hint and the Alignment row with its title. */
export function heroStatsList(stats: HeroProfileData['stats'], rosterLives: readonly number[]): HTMLElement {
  const dl = el('dl', 'heroStats');
  for (const [label, value] of stats) {
    const row = el('div');
    row.append(el('dt', undefined, label), el('dd', undefined, value));
    if (label === 'Life') {
      const hint = lifeSpreadHint(Number(value), rosterLives);
      const h = el('dd', 'heroLifeHint', hint);
      h.dataset['hint'] = hint;
      row.append(h);
    }
    if (label === 'Alignment') row.title = ALIGNMENT_HINT;
    dl.append(row);
  }
  return dl;
}

/** The `<ul class="heroAbilities">`: one item per ability (icon, name, kind, key with the Player 2 key as title, description), then the element's Trap row (key 3). */
export function heroAbilityList(abilities: HeroProfileData['abilities'], trap?: HeroProfileData['trap']): HTMLElement {
  const ul = el('ul', 'heroAbilities');
  for (const a of abilities) {
    const li = el('li', 'heroAbility');
    const key = asWritten(el('span', 'heroKey', a.key));
    key.title = `Player 2: ${a.keyP2}`;
    const text = el('div', 'heroAbilityText');
    const title = el('p', 'heroAbilityName');
    title.append(asWritten(el('b', undefined, a.name)), a.kind === a.name ? ' ' : ` (${a.kind}) `, key); // "Snag", not "Snag (Snag)"
    text.append(title, el('p', 'heroAbilityDesc', a.description));
    li.append(abilityIcon(a.mark, a.sprite), text);
    ul.append(li);
  }
  if (trap) {
    const li = el('li', 'heroAbility heroTrap');
    const key = asWritten(el('span', 'heroKey', trap.key));
    key.title = `Player 2: ${trap.keyP2}`;
    const text = el('div', 'heroAbilityText');
    const title = el('p', 'heroAbilityName');
    const name = el('b', undefined, 'Trap: ');
    name.append(asWritten(el('span', undefined, trap.name)));
    title.append(name, ' ', key);
    text.append(title, el('p', 'heroAbilityDesc', trap.description));
    li.append(text);
    ul.append(li);
  }
  return ul;
}

/** The focused-hero panel. `show` rebuilds it for a hero (cheap: a handful of nodes); `onAdd` adds the "Add to team" button. */
/** `lifeOf` gives the life a hero starts a match with (the HUD number); without it the raw data value shows. */
export function heroPanel(onAdd?: () => void, lifeOf?: (id: CharacterId) => number, roster?: readonly CharacterId[], keys: () => Bindings = getBindings): HeroPanel {
  const rosterIds = roster ?? CHARACTERS.filter((c) => ELEMENT_ORDER.includes(c.element)).map((c) => c.id);
  const rosterLives = (): number[] => rosterIds.map((r) => lifeOf?.(r) ?? getCharacter(r).maxHealth);
  const node = el('section', 'heroPanel');
  node.setAttribute('aria-label', 'Hero details');
  // "Add to team": assigns the shown hero (the mouse alternative to a second click).
  const add = el('button', 'menuButton heroAdd', 'Add to team');
  add.type = 'button';
  add.addEventListener('click', () => {
    onAdd?.();
  });
  let detailsOpen = false; // the "Details" disclosure is closed until the player opens it, and stays as they left it for the next hero
  let shownId: CharacterId | undefined;
  const show = (id: CharacterId): void => {
    shownId = id;
    const p = heroProfile(id, lifeOf?.(id), heroFacts(id), keys());
    node.textContent = '';
    node.dataset['element'] = p.element;
    void applyBackdrop(node, 'hero', p.element); // decoration only: a failed index fetch leaves the plain panel
    const face = el('span', 'heroPortrait heroFace');
    face.style.backgroundImage = faceUrl(id);
    face.setAttribute('aria-hidden', 'true');
    const head = el('div', 'heroHead');
    const mark = el('span', 'heroMark', ELEMENT_MARKS[p.element] ?? '');
    mark.setAttribute('aria-hidden', 'true');
    head.append(asWritten(el('h3', 'heroName', p.name)), el('p', 'heroKind'), el('p', 'heroBlurb', p.blurb));
    const badge = styleBadge(p.style, true);
    badge.title = RUN_WORDS[p.style].slice(1, -1); // the Run hint lives in a tooltip, not on the panel (MENU-B trim)
    head.querySelector('.heroKind')?.append(mark, ` ${p.element} `, badge);
    const stats = heroStatsList(p.stats, rosterLives());
    const statHint = p.stats.some(([label]) => label === 'Alignment') ? [el('p', 'heroStatHint', ALIGNMENT_HINT)] : []; // outside the <dl>: a <p> inside it fails the axe definition-list rule
    const quirks = heroQuirks(id);
    const quirkRow = quirks.length > 0 ? [el('ul', 'heroQuirks')] : [];
    const quirkList = quirkRow[0];
    if (quirkList) {
      quirkList.setAttribute('aria-label', 'Quirks');
      for (const q of quirks) quirkList.append(el('li', 'heroQuirk', q));
    }
    const abil = heroAbilityList(p.abilities, p.trap);
    const lesson = heroLessonBlock(id, keys());
    const top = el('div', 'heroTop');
    top.append(face, head);
    // MENU-B: stats stay in view; abilities and the lesson sit behind a "Details" disclosure so the picker stays the main thing.
    const details = el('details', 'heroDetails');
    details.open = detailsOpen;
    details.addEventListener('toggle', () => {
      detailsOpen = details.open;
    });
    details.append(el('summary', 'heroDetailsTitle', 'Details'), el('h4', 'heroAbilitiesTitle', 'Abilities'), abil, ...(lesson ? [lesson] : []));
    node.append(top, ...(onAdd ? [add] : []), stats, ...statHint, ...quirkRow, details);
  };
  // A second tab's rebind: only the key names are rewritten, so Details and the keyboard stay.
  followKeys(node, () => {
    if (shownId === undefined) return;
    const p = heroProfile(shownId, lifeOf?.(shownId), heroFacts(shownId), keys());
    swapEach(node, heroAbilityList(p.abilities, p.trap), '.heroKey');
    const lesson = heroLessonBlock(shownId, keys());
    if (lesson) swapEach(node, lesson, '.heroLessonName');
  });
  const setAction = (label: string): void => {
    add.textContent = label;
  };
  return { node, show, setAction };
}

interface HeroGridOptions {
  readonly races: readonly CharacterId[];
  /** Builds the tile content (after the face): called once per hero. */
  readonly onTile?: (tile: HTMLButtonElement, id: CharacterId, index: number) => void;
}

/**
 * The portrait grid: a heading per element, its heroes (three or six) under it. Returns the grid, the heroes in cursor order (rows of
 * `columns()`, so index +/- 1 moves sideways and +/- columns moves a row) and the tile of each.
 */
export function heroGrid(o: HeroGridOptions): { grid: HTMLElement; order: CharacterId[]; tiles: HTMLButtonElement[]; columns: () => number } {
  const order = heroesByElement(o.races);
  const grid = el('div', 'heroGrid');
  // Desktop columns = heroes per element (3 for 12 heroes, 6 for 24); a phone is always 3 (CSS, `PHONE_COLUMNS`).
  const perElement = heroesPerElement(o.races);
  grid.dataset['cols'] = String(perElement);
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Heroes');
  const tiles: HTMLButtonElement[] = [];
  let last = '';
  order.forEach((id, i) => {
    const p = heroProfile(id);
    if (p.element !== last && ELEMENT_ORDER.includes(p.element)) {
      last = p.element;
      const h = el('h3', 'heroGroup');
      h.dataset['element'] = p.element;
      const mark = el('span', 'heroMark', ELEMENT_MARKS[p.element] ?? '');
      mark.setAttribute('aria-hidden', 'true');
      h.append(mark, ` ${p.element}`);
      grid.append(h);
    }
    const t = el('button', 'menuButton heroTile');
    t.type = 'button';
    t.dataset['element'] = p.element;
    const face = el('span', 'heroFace heroTileFace');
    face.style.backgroundImage = faceUrl(id);
    face.setAttribute('aria-hidden', 'true');
    const badge = styleBadge(p.style, false);
    badge.setAttribute('aria-hidden', 'true');
    t.append(face, asWritten(el('span', 'heroTileName', p.name)), badge, el('span', 'srOnly', ` (${p.element}, ${STYLE_WORDS[p.style]})`));
    t.dataset['hero'] = id;
    if (isHeroLessonDone(id)) t.append(tileDoneChip());
    o.onTile?.(t, id, i);
    tiles.push(t);
    grid.append(t);
  });
  return { grid, order, tiles, columns: () => heroColumns(grid, perElement) };
}

