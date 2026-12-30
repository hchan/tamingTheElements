import type { CharacterId } from '@core/index';
import { disableHandingKeys, asWritten, el, jumpToFightChip, markMoreBelow } from '../dom';
import { select } from './arcade-versus';
import { faceUrl } from './hero-panel';
import { heroSelectBackdrop } from './hero-select-backdrop';
import { selectValues, type KeptPick } from './kept-pick';
import { raceLabel, rosterView } from './roster-view';
import { SPLASH_SKIP, skipSplashByPad } from './tour-splash-pad';
import '../styles/tour-pick.css';
import '../styles/picker-min-text.css';

/**
 * DOM of the World Tour screens (FUN-DESIGN 2.18, WP-tour-shell): the team picker and plain cards (resume, stage, defeat, game
 * over, ending). Native labelled selects, buttons and links in the existing menu classes, so keyboard, touch and the 44 px rule
 * work without new CSS; every state is stated in words (never colour alone). Lazy-loaded with the Tour (`src/game/app/tour.ts`).
 */

/** Element ids of the victory screen and its Play again button (CSS and e2e select them by these strings). */
export const TOUR_ENDING_ID = 'tourEnding';
export const TOUR_AGAIN_ID = 'tourAgain';

export interface TourAction {
  readonly id: string;
  readonly label: string;
  readonly onClick: () => void;
  /** Disabled buttons stay in the page (announced as dimmed) with their reason in the label. */
  readonly disabled?: boolean;
}

/** One chip on the stage card's Controls row: key caps, then the action word ("W A S D" + "Move"). */
export interface TourKeyChip { readonly keys: readonly string[]; readonly action: string; readonly note?: string }
export type TourFact =
  | { readonly key: string; readonly label: string; readonly value: string }
  | { readonly key: string; readonly label: string; readonly rows: readonly (readonly TourKeyChip[])[] };

export interface TourCardOptions {
  readonly id: string;
  readonly heading: string;
  /** One paragraph each. */
  readonly lines: readonly string[];
  readonly actions: readonly TourAction[];
  /** Adds the Main Menu link after the buttons (default true). */
  readonly menu?: boolean;
  /** Label and value rows (the stage card): each a scannable `Label: value` line, `key` is a stable hook for decoration. A `rows` fact is key chips (the Controls row). */
  readonly facts?: readonly TourFact[];
  /** Shown between the paragraphs and the buttons (the Tour map). */
  readonly extra?: HTMLElement;
  /** Puts the card on a panel like the stage card's, textured with this element's tile; the first enabled button is the main one. */
  readonly panelElement?: string;
  /** Puts that panel on a box inside the page instead of on the page: the game-over page draws its lose art on its own `::before`. */
  readonly panelInset?: boolean;
}

const mainMenuLink = (): HTMLAnchorElement => {
  const a = el('a', 'menuButton', 'Main Menu');
  a.href = '#main';
  return a;
};

/** A heading, paragraphs, buttons, and a link back to the main menu. The first enabled button is the one to press next. */
export function tourCardView(o: TourCardOptions): HTMLElement {
  const page = el('div', 'menuPage');
  page.id = o.id;
  const box = o.panelElement !== undefined && o.panelInset === true ? el('div') : page;
  if (o.panelElement !== undefined) {
    box.classList.add('tourPanelCard');
    box.dataset['element'] = o.panelElement;
  }
  box.append(el('h1', 'heading', o.heading), ...o.lines.map((t) => el('p', undefined, t)));
  for (const f of o.facts ?? []) {
    const p = el('p', 'tourFact');
    p.dataset['fact'] = f.key;
    const value = el('span', 'tourFactValue');
    if ('rows' in f) {
      p.classList.add('tourKeys');
      for (const row of f.rows) {
        const r = el('span', 'tourKeyRow');
        row.forEach((c, i) => {
          if (i > 0) r.append(' ');
          const chip = el('span', 'tourKey');
          // A space between keys, so copied or spoken text does not read "9" "0" as "90".
          chip.append(...c.keys.flatMap((k, j) => (j > 0 ? [' ', asWritten(el('kbd', undefined, k))] : [asWritten(el('kbd', undefined, k))])));
          if (c.action !== '') chip.append(' ', c.action);
          if (c.note !== undefined) chip.append(' ', el('span', 'tourKeyNote', c.note));
          r.append(chip);
        });
        value.append(r, ' ');
      }
    } else value.textContent = f.value;
    p.append(el('span', 'tourFactLabel', `${f.label}:`), ' ', value);
    box.append(p);
  }
  if (o.extra) box.append(o.extra);
  const actions = el('div');
  const main = o.panelElement === undefined ? undefined : o.actions.find((a) => a.disabled !== true);
  if (o.panelElement !== undefined) actions.className = 'tourPanelActions';
  for (const a of o.actions) {
    const b = el('button', a === main ? 'menuButton tourPanelCta' : 'menuButton', a.label);
    b.type = 'button';
    b.id = a.id;
    b.disabled = a.disabled === true;
    b.addEventListener('click', a.onClick);
    actions.append(b);
  }
  if (o.menu !== false) actions.append(mainMenuLink());
  box.append(actions);
  if (box !== page) page.append(box);
  return page;
}

interface TourVictoryOptions {
  readonly heroes: readonly { readonly id: CharacterId; readonly name: string }[];
  /** Words for the run summary, one paragraph each (stages, continues). */
  readonly lines: readonly string[];
  readonly onAgain: () => void;
}

/**
 * The World Tour victory screen: a title card, the three heroes' portraits, the run summary and Play again / Main Menu. The glow
 * is CSS and only animates when motion is allowed; the portraits are decoration (the names are in the text).
 */
export function tourVictoryView(o: TourVictoryOptions): HTMLElement {
  const page = el('div', 'menuPage tourVictory');
  page.id = TOUR_ENDING_ID;
  const team = el('ul', 'tourVictoryTeam');
  for (const h of o.heroes) {
    const li = el('li');
    const face = el('span', 'heroFace');
    face.setAttribute('aria-hidden', 'true');
    face.style.backgroundImage = faceUrl(h.id);
    li.append(face, el('b', undefined, h.name));
    team.append(li);
  }
  const stats = el('div', 'tourVictoryStats');
  stats.append(...o.lines.map((t) => el('p', undefined, t)));
  const again = el('button', 'menuButton tourFightCta', 'Play again');
  again.type = 'button';
  again.id = TOUR_AGAIN_ID;
  again.addEventListener('click', o.onAgain);
  const menu = el('a', 'menuButton', 'Main Menu');
  menu.href = '#main';
  const actions = el('div', 'tourVictoryActions');
  actions.append(again, menu);
  page.append(
    el('p', 'tourVictoryKicker', 'World Tour'),
    el('h1', 'heading', 'The tour is complete!'),
    el('p', 'tourVictorySub', 'You beat all nine stages, the Eternal Void included.'),
    team,
    stats,
    actions,
  );
  return page;
}

export interface SplashMember {
  readonly name: string;
  readonly element: string;
  readonly id?: CharacterId;
}

export interface SplashSide {
  readonly who: string;
  /** "Fiara (fire)". */
  readonly name: string;
  readonly element: string;
  /** The hero, for the big portrait (omitted: no portrait). */
  readonly id?: CharacterId;
  /** The rest of the team (partners or enemy bench), shown small under the lead. */
  readonly bench?: readonly SplashMember[];
}

/** The stage and continues chip in the fight corner (plain text, never a live region); inline style so it sits right before any stylesheet loads. */
export function tourStageChip(stage: number, total: number, continues: number): HTMLElement {
  const chip = el('p', 'tourHudStage');
  chip.id = 'tourHudStage';
  const left = continues === 0 ? 'No continues left' : `${String(continues)} ${continues === 1 ? 'continue' : 'continues'} left`;
  const a = el('span', undefined, `Stage ${String(stage)} of ${String(total)}`);
  const b = el('span', undefined, left);
  a.style.display = b.style.display = 'block'; // two short lines: narrow enough to clear the action bar at phone-landscape size
  chip.append(a, ' ', b);
  Object.assign(chip.style, {
    position: 'absolute',
    right: '8px', // the action bar fills the bottom-left (ability names were hidden under the chip); its right end stays clear
    textAlign: 'right',
    bottom: '8px',
    margin: '0',
    zIndex: '4',
    pointerEvents: 'none',
    font: '600 clamp(12px, 1.7vh, 15px)/1.25 georgia, serif',
    color: '#ece6d6',
    background: 'rgb(10 10 16 / 0.72)',
    padding: '4px 8px',
    borderRadius: '4px',
    whiteSpace: 'nowrap',
  });
  return chip;
}

/**
 * The versus splash shown between Fight and the match (WP-tour-splash-ending): "Stage N of 9", your lead against the opponent lead,
 * each as an element shape plus words. Decorative SVG is hidden from assistive tech; the caller owns the timer and skipping.
 */
export function tourSplashView(
  stage: string,
  you: SplashSide,
  foe: SplashSide,
  glyph: (element: string) => SVGElement,
  stageName?: string,
  subtitle?: string,
  boss = false,
): HTMLElement {
  const page = el('div', 'menuPage');
  page.id = 'tourSplash';
  if (boss) page.dataset['boss'] = 'true';
  const side = (s: SplashSide): HTMLElement => {
    const d = el('div', 'vsFighter');
    d.dataset['element'] = s.element;
    // The portrait is decoration: the words below carry the name and element.
    const face = el('span', 'heroFace');
    face.setAttribute('aria-hidden', 'true');
    face.style.imageRendering = 'auto'; // the 80 px strips are scaled by a non-integer factor: smooth, not nearest-neighbour (QA r66)
    if (s.id !== undefined) face.style.backgroundImage = faceUrl(s.id);
    else face.hidden = true;
    const name = el('p', 'vsName', `${s.who}: ${s.name}`);
    name.dataset['element'] = s.element;
    d.append(face, glyph(s.element), name);
    if (s.bench && s.bench.length > 0) {
      d.append(el('p', 'vsBenchLabel', 'Teammates'));
      const ul = el('ul', 'vsBench');
      ul.setAttribute('aria-label', s.who === 'You' ? 'Your teammates' : "Opponent's teammates");
      for (const m of s.bench) {
        const li = el('li');
        li.dataset['element'] = m.element;
        const f = el('span', 'heroFace vsBenchFace');
        f.setAttribute('aria-hidden', 'true');
        f.style.width = f.style.height = 'clamp(32px, 7vh, 56px)';
        f.style.imageRendering = 'auto';
        if (m.id !== undefined) f.style.backgroundImage = faceUrl(m.id);
        li.append(f, el('span', 'vsBenchName', m.name));
        ul.append(li);
      }
      d.append(ul);
    }
    return d;
  };
  const row = el('div', 'vsCard');
  row.append(side(you), el('strong', 'vsVs', 'VS'), side(foe));
  page.append(el('h1', 'heading', stage));
  if (stageName !== undefined) page.append(el('p', 'vsStageName', stageName));
  if (subtitle !== undefined) page.append(el('p', 'vsStageSub', subtitle));
  const hint = el('p', undefined, SPLASH_SKIP);
  page.append(row, hint);
  skipSplashByPad(page, hint);
  return page;
}

/** The one plain line under the Play heading (MENU-D); the dom test caps it at 100 characters. */
export const TOUR_INTRO = 'Pick three heroes, then fight through nine stages. Your run is saved in this browser.';
/** The same line when storage is known not to keep the run: no promise of saving. */
export const TOUR_INTRO_UNSAVED = 'Pick three heroes, then fight through nine stages.';

export interface TourPickOptions {
  readonly races: readonly CharacterId[];
  readonly current: readonly [string, string, string];
  /** The selects in `current` whose hero the player chose; the rest show as suggestions. */
  readonly mine?: readonly string[];
  /** Called after every change with the picker as it now stands. */
  readonly onKeep?: (pick: KeptPick) => void;
  readonly onStart: (v: { hero1: string; hero2: string; hero3: string }) => void;
  /** Adds a Challenges button that calls this with the Hero 1 slot's value ('' when empty). */
  readonly onChallenges?: (lead: string) => void;
}

const NAMES = ['hero1', 'hero2', 'hero3'] as const;
const LABELS = ['Hero 1 (lead)', 'Hero 2', 'Hero 3'] as const;

/**
 * The World Tour team picker on the shared MvC-style roster (`roster-view.ts`): one numbered team stack, the element-grouped grid and
 * the focused hero's panel. A pick (click, Enter, Space, pad A) locks the hero into the next empty slot, cancel (Q, pad B) pops the
 * last pick, Random fills one slot, a click on a filled row or Delete removes it. The three real selects stay in the form, visually
 * hidden and out of the Tab order, so the form data and labels are unchanged. Start waits until all three slots hold a hero.
 */
export function tourPickView(o: TourPickOptions): HTMLElement {
  const page = el('div', 'menuPage');
  page.id = 'tourPick';
  page.append(el('h1', 'heading', 'World Tour'));
  const intro = el('p', 'tourIntro', TOUR_INTRO);
  intro.title = TOUR_INTRO; // the line is ellipsis-clipped on narrow menus (tour-pick.css); hover shows it whole
  const races = [{ value: '', label: 'Empty' }, ...o.races.map((r) => ({ value: r, label: raceLabel(r) }))];
  const form = el('form', 'settingsForm heroSelect');
  const hidden = el('fieldset', 'settingsGroup srOnly');
  hidden.setAttribute('aria-hidden', 'true');
  hidden.append(el('legend', undefined, 'Your team'));
  NAMES.forEach((n, i) => {
    const row = select(n, LABELS[i] ?? n, races, o.current[i]);
    row.querySelector('select')?.setAttribute('tabindex', '-1');
    hidden.append(row);
  });
  const fields = form.elements as unknown as Record<string, HTMLSelectElement>;
  const hint = el('p', 'heroHint');
  hint.id = 'tourHint';
  const start = el('button', 'menuButton tourStartCta', 'Start tour');
  start.setAttribute('aria-describedby', 'tourHint');
  start.type = 'submit';
  start.id = 'tourStart';
  const back = el('a', 'menuButton', 'Back');
  back.href = '#main';
  const roster = rosterView({
    races: o.races,
    fields: () => fields,
    sides: [NAMES, []],
    single: true,
    ...(o.mine ? { mine: o.mine } : {}),
    rowId: (n) => `tourSlot${String(NAMES.indexOf(n as (typeof NAMES)[number]) + 1)}`,
    changed: () => form.dispatchEvent(new Event('change')),
    // click(), not form.requestSubmit(): Safari before 16 has none. A disabled button ignores it.
    fight: () => { start.click(); },
  });
  const random = el('button', 'menuButton vsRandom', 'Random');
  random.type = 'button';
  random.id = 'tourRandom';
  random.addEventListener('click', () => {
    roster.randomAimed();
  });
  const actions = el('div', 'heroActions');
  const challenges = o.onChallenges;
  if (challenges) {
    const b = el('button', 'menuButton', 'Challenges');
    b.type = 'button';
    b.id = 'tourChallenges';
    b.addEventListener('click', () => { challenges(fields['hero1']?.value ?? ''); });
    actions.append(random, start, hint, b, back);
  } else actions.append(random, start, hint, back);
  const scroll = el('div', 'pickScroll');
  scroll.append(intro, hidden, roster.node);
  form.append(jumpToFightChip([start, random]), scroll, actions);
  const more = markMoreBelow(scroll);
  const sync = (): void => {
    roster.refresh();
    heroSelectBackdrop(page, fields['hero1']?.value ?? ''); // splash art follows the lead hero
    const missing = roster.empties();
    disableHandingKeys(start, missing > 0, random);
    hint.hidden = missing === 0;
    hint.textContent = missing === 0 ? '' : missing === NAMES.length ? 'Pick 3 heroes' : `Pick ${String(missing)} more hero${missing === 1 ? '' : 'es'}`;
    more();
  };
  sync();
  // A change made straight on a hero select (assistive tech, autofill, tests) counts as a pick and moves the detail pane.
  form.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) roster.confirm(e.target.name);
    sync();
    o.onKeep?.({ values: selectValues(form), mine: roster.mine() });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (roster.empties() > 0) {
      const live = roster.node.querySelector('[role=status]');
      if (live) live.textContent = 'Pick all three heroes first.';
      return;
    }
    o.onStart(Object.fromEntries(new FormData(form)) as { hero1: string; hero2: string; hero3: string });
  });
  page.append(form);
  return page;
}
