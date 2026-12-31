import { type CharacterId } from '@core/index';
import { CHARACTERS } from '@core/menu-index';
import { cap } from '../../game/platform/text';
import { STAGE_ELEMENT_LIST } from '../../game/platform/splash-art';
import { codeLabel, getBindings, type Bindings, type GameAction } from '../../game/platform/input/bindings';
import { disableHandingKeys, el, jumpToFightChip, markMoreBelow } from '../dom';
import { swapEach } from './follow-save';
import { heroSelectBackdrop } from './hero-select-backdrop';
import { selectValues, type KeptPick } from './kept-pick';
import { leadBackdrop } from './select-backdrop';
import { fightHintText, stageHintText } from './arcade-versus-hints';
import { heroLife, raceLabel, rosterView } from './roster-view';
import { boardAnnouncement, boardToggleRow, isBoardOn, type BoardToggleSpec } from './board-toggle';
import '../styles/picker-compact.css';
import '../styles/picker-min-text.css';

// Moved to roster-view.ts (shared with the tour); callers keep importing them from here.
export { heroLife, raceLabel };
export { arcadeResultsView, type ResultsViewOptions } from './arcade-versus-results';

/**
 * Player 1's side of the two-player key sheet, as (action word, key) pairs, read from the bindings in use. Attacks and
 * movement name the last bound key (Space, Enter, W A S D by default), the rest the first. Player 2's keys are fixed
 * (`src/game/input/local-two.ts`).
 */
function p1Keys(b: Bindings): readonly (readonly [string, string])[] {
  const key = (code: string | undefined): string => (code === undefined ? 'unbound' : codeLabel(code));
  const first = (a: GameAction): string => key(b[a][0]);
  const last = (a: GameAction): string => key(b[a][b[a].length - 1]);
  return [
    ['Move', (['up', 'left', 'down', 'right'] as const).map(last).join(' ')], ['Attack', last('slot1')], ['2nd attack', last('slot2')],
    ['Dash', first('dash')], ['Guard', first('guard')], ['Super', first('super')], ['Weather', first('weather')],
    ['Charge', first('charge')], ['Trap', first('trap')], ['Element', first('elemental')], ['Cleanse', key(b.cleanse[0] ?? b.slot5[0])], ['Run', b.run.length === 0 ? 'Tab' : first('run')], ['Bench Heal', first('benchHeal')],
    ['Tag', first('slot3')], ['Tag 2', first('slot4')],
  ];
}
/** The names of fixed physical keys, as the player's keyboard layout prints them. */
const named = (...codes: readonly string[]): string => codes.map(codeLabel).join(' ');
function p2Keys(): readonly (readonly [string, string])[] {
  return [
    ['Move', named('KeyI', 'KeyJ', 'KeyK', 'KeyL')], ['Attack', named('KeyU')], ['2nd attack', named('KeyO')], ['Dash', named('KeyY')],
    ['Guard', named('KeyN')], ['Super', named('KeyB')], ['Weather', named('KeyT')], ['Charge', named('KeyG')], ['Trap', named('KeyM')],
    ['Element', named('Semicolon')], ['Cleanse', named('Quote')], ['Run', named('Slash')], ['Bench Heal', named('BracketRight')],
    ['Tag', named('Period')], ['Tag 2', named('Comma')],
  ];
}
/** The picker's own keys (not the battle keys): move the cursor, pick, undo the last pick, swap it with the hero before. */
const p1Pick = (): string => `On this screen: ${named('KeyW', 'KeyA', 'KeyS', 'KeyD')} move the cursor, Space picks, ${named('KeyQ')} cancels, ${named('KeyE')} picks a random hero.`;
const p2Pick = (): string => `On this screen: ${named('KeyI', 'KeyJ', 'KeyK', 'KeyL')} move the cursor, ${named('KeyU')} picks, ${named('KeyO')} cancels, ${named('KeyP')} picks a random hero.`;

export interface PickValues {
  readonly player: string;
  readonly enemy: string;
  readonly level: string;
  /**
   * '1' (1v1), '2' (2v2 tag team, WP-arcade-tag-view) or '3' (3v3, WP-arcade-3v3); the partner is the player's second
   * race (2v2 and 3v3), partner2 the third (3v3 only).
   */
  readonly size?: string;
  readonly partner?: string;
  readonly partner2?: string;
  /** Player 2's second and third hero (local two-player, WP-pvp-3heroes). */
  readonly enemyPartner?: string;
  readonly enemyPartner2?: string;
  /** 'ai' (default) or 'local': two players on this computer. */
  readonly mode?: string;
  /** 'fire', 'water', 'earth' or 'air'; '' (or absent) for a random arena. */
  readonly stage?: string;
  /** 'even' (default), 'player-up' (You up) or 'enemy-up' (Foe up): a Versus handicap against the computer. */
  readonly handicap?: string;
  /** The Board toggle: true plays the match as turns on a board. Absent when the screen shows no toggle. */
  readonly board?: boolean;
}

interface PickViewOptions {
  readonly races: readonly CharacterId[];
  readonly levels: readonly { readonly value: string; readonly label: string }[];
  readonly current: PickValues;
  /** The selects in `current` whose hero the player chose; the rest show as suggestions. */
  readonly mine?: readonly string[];
  /** The partner assist variant chosen before, per hero id. */
  readonly assist?: Readonly<Record<string, number>>;
  /** The computer fight's Team size from before two players were chosen (`KeptPick.soloSize`). */
  readonly soloSize?: string;
  /** Called after every change with the picker as it now stands. */
  readonly onKeep?: (pick: KeptPick) => void;
  readonly onStart: (v: PickValues) => void;
  /** The Board toggle to show in the options grid (null or absent: none). */
  readonly boardOption?: BoardToggleSpec | null;
  /** The sim difficulty of a Handicap choice, so the picker shows the life Player 1 will have; absent = 1. */
  readonly handicapDifficulty?: (handicap: string) => number;
  /** Player 1's keys in a two-player fight (those Player 2 owns dropped); absent: the bindings in use. */
  readonly p1Bindings?: Bindings;
  /** `p1Bindings` read afresh, for the hero panel. */
  readonly p1Live?: () => Bindings;
  /** Names of Player 1's keys that are off in a two-player fight because Player 2 uses them. */
  readonly p1Lost?: readonly string[];
}

/** A labelled select with id `arcade<Name>`; `name` is the `PickValues` key it fills. */
export function select(name: string, label: string, options: readonly { value: string; label: string }[], value = '', heroes = false): HTMLElement {
  const id = `arcade${cap(name)}`;
  const row = el('div', 'settingsOption');
  const lab = el('label', undefined, label);
  lab.htmlFor = id;
  const input = el('select');
  input.id = id;
  input.name = name;
  for (const o of options) {
    const opt = el('option', undefined, o.label);
    opt.value = o.value;
    opt.selected = o.value === value;
    input.append(opt);
  }
  // A word the list does not offer (a damaged stored pick) would leave it blank: the first option stays instead.
  if (value !== '' && options.some((o) => o.value === value)) input.value = value;
  if (heroes) {
    // A hero picker voices its clicks as the picked hero's element (ui-sfx reads the nearest data-element).
    const tag = (): void => {
      const e = CHARACTERS.find((c) => c.id === input.value)?.element;
      if (e === undefined) delete row.dataset['element'];
      else row.dataset['element'] = e;
    };
    tag();
    input.addEventListener('change', tag);
  }
  row.append(lab, ' ', input);
  return row;
}

/**
 * Styled replacement for a native select (Opponent, Team, AI level): a radio group of buttons over the real select, which stays in
 * the DOM (same id, name and value, hidden from sight, Tab and assistive tech) so form data, labels and probes are unchanged.
 * Returns a refresh to call after the select was changed by code.
 */
function segmented(row: HTMLElement, describedBy?: string): () => void {
  const input = row.querySelector('select');
  if (!input) return () => undefined;
  input.tabIndex = -1;
  input.classList.add('vsNativeTwin');
  input.setAttribute('aria-hidden', 'true');
  const group = el('div', 'vsSegmented');
  group.setAttribute('role', 'radiogroup');
  // QA r28: the choices are role=radio (not button): getByRole('radio', { name: '2v2 tag team' }). The group stays unnamed so getByLabel('Team') still finds only the select.
  const buttons = [...input.options].map((o) => {
    const b = el('button', 'vsSegment', o.label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    if (describedBy) b.setAttribute('aria-describedby', describedBy);
    b.dataset['value'] = o.value;
    b.addEventListener('click', () => {
      if (input.disabled || input.value === o.value) return;
      input.value = o.value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    return b;
  });
  const refresh = (): void => {
    const any = buttons.some((x) => x.dataset['value'] === input.value);
    for (const b of buttons) {
      const on = b.dataset['value'] === input.value;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('vsSegmentOn', on);
      b.disabled = input.disabled || row.hasAttribute('data-locked');
      b.tabIndex = on || (!any && b === buttons[0]) ? 0 : -1;
    }
  };
  group.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    const edge = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : -1;
    if ((d === 0 && edge < 0) || input.disabled) return;
    e.preventDefault();
    e.stopPropagation();
    const i = buttons.findIndex((b) => b.dataset['value'] === input.value);
    const next = edge >= 0 ? buttons[edge] : buttons[(i + d + buttons.length) % buttons.length];
    next?.click();
    next?.focus();
  });
  group.append(...buttons);
  row.append(group);
  refresh();
  return refresh;
}

const keyList = (title: string, side: 'vsP1' | 'vsP2', pick: string, keys: readonly (readonly [string, string])[]): HTMLElement => {
  const box = el('section', 'vsKeysPlayer');
  const h = el('h3', 'vsKeysTitle');
  h.append(el('span', `vsChip ${side}`, side === 'vsP1' ? 'P1' : 'P2'), ` ${title}`);
  const dl = el('dl', 'vsKeyList');
  for (const [word, k] of keys) {
    const row = el('div');
    row.append(el('dt', undefined, word), el('dd', undefined, k));
    dl.append(row);
  }
  box.append(h, dl, el('p', 'vsKeysPick', pick));
  return box;
};

/** The option rows a board run ignores. */
const BOARD_IGNORES = ['mode', 'size', 'handicap', 'stage'] as const;
const HERO_NAMES = ['player', 'partner', 'partner2', 'enemy', 'enemyPartner', 'enemyPartner2'] as const;
const SIDE_NAMES: readonly [readonly string[], readonly string[]] = [HERO_NAMES.slice(0, 3), HERO_NAMES.slice(3)];
type Fields = Record<string, HTMLSelectElement>;
const sel = (f: Fields, n: string): HTMLSelectElement => f[n] as HTMLSelectElement;

/** Key labels that would vanish into the punctuation of a comma-separated sentence. */
const SPELLED: Readonly<Record<string, string>> = { ',': 'Comma', '.': 'Full stop', ';': 'Semicolon' };

/** The key sheet is folded away: a collapsed <details> that only exists for two players on one screen. */
function keysFold(p1: Bindings, lost: readonly string[]): HTMLDetailsElement {
  const hint = el('details', 'vsKeysFold');
  hint.id = 'arcadeLocalHelp';
  const keys = el('div', 'vsKeys');
  keys.append(
    keyList('Player 1 keys', 'vsP1', p1Pick(), p1Keys(p1)),
    keyList('Player 2 keys', 'vsP2', p2Pick(), p2Keys()),
    el('p', 'vsPads', 'Gamepads work too: the first one connected is Player 1, the second Player 2. A picks, B cancels, Y picks a random hero, Start fights. LB and RB reach the other choices.'),
  );
  // The summary says so too: the sheet is folded, and a silently dead key looks like a fault.
  if (lost.length > 0) {
    const note = el('p', 'vsPads', `Off for Player 1 in this mode, because Player 2 uses them: ${lost.map((k) => SPELLED[k] ?? k).join(', ')}.`);
    note.id = 'arcadeKeysLost';
    keys.append(note);
  }
  hint.append(el('summary', 'vsKeysSummary', lost.length > 0 ? 'Keys for two players (some Player 1 keys are off)' : 'Keys for two players'), keys);
  return hint;
}

/** Another tab rebound: rewrites the open key sheet; its fold, and the keyboard on it, stay. */
export function redrawKeysFold(page: ParentNode, p1: Bindings, lost: readonly string[]): void {
  const old = page.querySelector('#arcadeLocalHelp');
  if (!old) return;
  const fresh = keysFold(p1, lost);
  swapEach(old, fresh, '.vsKeys');
  const summary = old.querySelector('summary');
  if (summary) summary.textContent = fresh.querySelector('summary')?.textContent ?? summary.textContent;
}

/** The options strip: who plays, team size, AI level and arena, each a radio group over its real select. */
const HANDICAPS = [{ value: 'even', label: 'Even' }, { value: 'player-up', label: 'You up' }, { value: 'enemy-up', label: 'Foe up' }];

function optionsStrip(o: PickViewOptions, refreshers: (() => void)[]): HTMLElement[] {
  const choice = (row: HTMLElement, describedBy?: string): HTMLElement => {
    refreshers.push(segmented(row, describedBy));
    row.classList.add('vsControl');
    return row;
  };
  const sizes = [{ value: '1', label: '1v1' }, { value: '2', label: '2v2 tag team' }, { value: '3', label: '3v3 tag team' }];
  const arenas = STAGE_ELEMENT_LIST.map((v) => ({ value: v, label: (v[0] ?? '').toUpperCase() + v.slice(1) }));
  const strip = el('div', 'vsOptions');
  strip.id = 'arcadeOptsRow';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Options');
  strip.append(
    choice(select('size', 'Team', sizes, o.current.size), ARCADE_TEAM_HINT_ID),
    choice(select('level', 'AI level', o.levels, o.current.level)),
    choice(select('handicap', 'Handicap', HANDICAPS, o.current.handicap ?? 'even')),
    choice(select('stage', 'Arena', [{ value: '', label: 'Random' }, ...arenas], o.current.stage ?? ''), ARCADE_STAGE_HINT_ID),
  );
  const mode = [{ value: 'ai', label: 'Computer' }, { value: 'local', label: 'Two players, same screen' }];
  // One two-column grid (Who plays | Team, AI level | Arena) with a shared label column; the strip dissolves into it (picker-compact.css).
  const grid = el('div', 'vsOptGrid');
  grid.id = 'arcadeOptsGrid';
  // The Board toggle takes the grid's free cell beside Arena, so it adds no height above the hero grid.
  const toggle = o.boardOption ? [boardToggleRow(o.boardOption, o.current.board === true)] : [];
  grid.append(choice(select('mode', 'Who plays', mode, o.current.mode)), strip, ...toggle);
  return [grid];
}

/** The six hero selects: the FormData contract and the labels tests use; hidden from sight, Tab and assistive tech. */
function heroSelects(o: PickViewOptions): HTMLElement[] {
  const options = [{ value: '', label: 'Empty' }, ...o.races.map((r) => ({ value: r, label: raceLabel(r) }))];
  const c = o.current;
  const rows = [
    select('player', 'Your race', options, c.player, true),
    select('partner', 'Your partner (2v2)', options, c.partner, true),
    select('partner2', 'Your third hero (3v3)', options, c.partner2, true),
    select('enemy', 'AI race', options, c.enemy, true),
    select('enemyPartner', 'Player 2 hero 2', options, c.enemyPartner, true),
    select('enemyPartner2', 'Player 2 hero 3', options, c.enemyPartner2, true),
  ];
  for (const r of rows) {
    r.classList.add('srOnly');
    r.setAttribute('aria-hidden', 'true');
    const s = r.querySelector('select');
    if (s) s.tabIndex = -1;
  }
  return rows;
}

/**
 * Enables each select for the team size and mode (the partner counts in 2v2 and 3v3, the third hero in 3v3) and relabels them.
 * A `board` run is always against the computer, so its AI level stays on even with two players chosen.
 */
function syncFields(form: HTMLElement, f: Fields, board: boolean): { local: boolean; size: string } {
  const local = f['mode']?.value === 'local';
  const size = f['size']?.value ?? '1';
  sel(f, 'partner').disabled = size === '1';
  sel(f, 'partner2').disabled = size !== '3';
  // Player 2's bench is the same size as Player 1's; only in local two-player.
  sel(f, 'enemyPartner').disabled = !local || size === '1';
  sel(f, 'enemyPartner2').disabled = !local || size !== '3';
  const noLevel = local && !board;
  sel(f, 'level').disabled = noLevel;
  sel(f, 'handicap').disabled = local;
  // The row's own display rule beats the hidden attribute, so hide by style (out of the layout and the accessibility tree).
  const hide = (n: string, off: boolean): void => {
    const row = sel(f, n).closest<HTMLElement>('.settingsOption');
    if (row) row.style.display = off ? 'none' : '';
  };
  hide('level', noLevel);
  hide('handicap', local);
  hide('enemyPartner', !local);
  hide('enemyPartner2', !local);
  const labels: [string, string][] = [
    ['arcadeEnemy', local ? 'Player 2 hero 1' : 'AI race'], ['arcadePlayer', local ? 'Player 1 hero 1' : 'Your race'],
    ['arcadePartner', local ? 'Player 1 hero 2' : 'Your partner (2v2)'], ['arcadePartner2', local ? 'Player 1 hero 3' : 'Your third hero (3v3)'],
  ];
  for (const [id, text] of labels) {
    const l = form.querySelector(`label[for="${id}"]`);
    if (l) l.textContent = text;
  }
  return { local, size };
}

/** One-line Versus intros (menu-cleanup MENU-B density); other-computer play points to Online. */
export const ARCADE_INTRO_ID = 'arcadeIntro';
export const ARCADE_STAGE_HINT_ID = 'arcadeStageHint';
export const ARCADE_TEAM_HINT_ID = 'arcadeTeamHint';
export const ARCADE_PAD_HINT_ID = 'arcadePadHint';
export const ARCADE_START_ID = 'arcadeStart';
export const ARCADE_RANDOM_ID = 'arcadeRandom';
export const VERSUS_INTRO_LOCAL = 'Two players, same screen. To play on another computer, use Online.';
export const VERSUS_INTRO_AI = 'Fight the computer. To play on another computer, use Online.';

const STAGE_BASE_HINT = 'Start arena. The Weather can change it.';
const TEAM_HINT = 'Tag team: partners share the fight. The bench heals.';
/** Against the computer only its starter is chosen here; the rest are drawn from the match seed. At most 60 characters (idea-b67). */
const TEAM_HINT_AI = 'Tag team: the bench heals. The computer draws its partners.';

/** Against the computer the key sheet, with its gamepad line, is hidden: the pad buttons get a line of their own. */
const PAD_HINT_AI = 'Pad: A pick, B cancel, Y random, Start fight, LB and RB options.';

function pickHints(): { hints: HTMLElement; stageHint: HTMLElement; teamHint: HTMLElement; padHint: HTMLElement } {
  const stageHint = el('p', 'heroHint', STAGE_BASE_HINT);
  stageHint.id = ARCADE_STAGE_HINT_ID;
  const teamHint = el('p', 'heroHint', TEAM_HINT);
  teamHint.id = ARCADE_TEAM_HINT_ID;
  const padHint = el('p', 'heroHint', PAD_HINT_AI);
  padHint.id = ARCADE_PAD_HINT_ID;
  const hints = el('div', 'vsHints');
  hints.append(stageHint, teamHint, padHint);
  return { hints, stageHint, teamHint, padHint };
}

function pickActions(start: HTMLButtonElement, onRandom: () => void): { actions: HTMLElement; random: HTMLButtonElement; fightHint: HTMLElement } {
  const fightHint = el('p', 'heroHint');
  fightHint.id = 'arcadeFightHint';
  start.setAttribute('aria-describedby', 'arcadeFightHint');
  const random = el('button', 'menuButton vsRandom', 'Random');
  random.type = 'button';
  random.id = ARCADE_RANDOM_ID;
  random.addEventListener('click', onRandom);
  const back = el('a', 'menuButton', 'Back');
  back.href = '#main';
  const actions = el('div', 'vsActions');
  actions.append(random, start, fightHint);
  actions.append(back);
  return { actions, random, fightHint };
}

export function arcadePickView(o: PickViewOptions): HTMLElement {
  const page = el('div', 'menuPage');
  page.id = 'arcadePick';
  page.append(el('h1', 'heading', 'Versus'));
  const intro = el('p', 'heroHint', '');
  intro.id = ARCADE_INTRO_ID;
  page.append(intro);
  const form = el('form', 'settingsForm vsForm');
  const f = form.elements as unknown as Fields;
  const hint = keysFold(o.p1Bindings ?? getBindings(), o.p1Lost ?? []);
  const refreshers: (() => void)[] = [];
  const set = el('fieldset', 'settingsGroup vsFieldset');
  const start = el('button', 'menuButton vsFight', 'Fight!');
  start.type = 'submit';
  start.id = ARCADE_START_ID;
  const roster = rosterView({
    races: o.races,
    fields: () => f,
    sides: SIDE_NAMES,
    assistFields: ['assistLead', 'assistPartner', 'assistPartner2'],
    panelAfterPick: true,
    ...(o.p1Live ? { localKeys: o.p1Live } : {}),
    ...(o.mine ? { mine: o.mine } : {}),
    ...(o.assist ? { assist: o.assist } : {}),
    difficulty: (side) => (side === 0 && !sel(f, 'handicap').disabled ? (o.handicapDifficulty?.(sel(f, 'handicap').value) ?? 1) : 1),
    changed: () => form.dispatchEvent(new Event('change')),
    // Shown where the Fight line is; the next change to the picker puts that line back.
    refused: (reason) => { fightHint.textContent = reason; fightHint.hidden = false; },
    // click(), not form.requestSubmit(): Safari before 16 has none. A disabled button ignores it.
    fight: () => { start.click(); },
  });
  const { hints, stageHint, teamHint, padHint } = pickHints();
  const legend = el('legend', 'srOnly', 'Fighters');
  set.append(legend, ...optionsStrip(o, refreshers), ...heroSelects(o), roster.node, hints);
  const { actions, random, fightHint } = pickActions(start, () => {
    roster.randomAimed();
  });
  const scroll = el('div', 'pickScroll');
  scroll.append(set, hint);
  // Keyboard shortcut past the long roster: first Tab stop, shown on focus, moves focus to Fight (or Random while Fight waits on empty slots).
  const jump = jumpToFightChip([start, random]);
  form.append(jump, scroll, actions);
  const more = markMoreBelow(scroll);
  const sync = (): void => {
    // A board run draws both teams and the computer plays the other side: every choice it ignores is off while the toggle is ticked.
    const board = isBoardOn(form, o.boardOption) === true;
    const { size } = syncFields(form, f, board);
    // A resumed Board game keeps its own AI level, named on the Board line, so the picker's is off and out of sight.
    const resumes = o.boardOption?.resumes === true;
    for (const n of [...BOARD_IGNORES, 'level']) sel(f, n).closest('.settingsOption')?.toggleAttribute('data-locked', board && (n !== 'level' || resumes));
    const levelRow = sel(f, 'level').closest<HTMLElement>('.settingsOption');
    if (levelRow && board && resumes) levelRow.style.display = 'none';
    roster.setLocked(board);
    random.disabled = board;
    const local = !board && f['mode']?.value === 'local';
    hint.hidden = !local;
    padHint.hidden = f['mode']?.value === 'local';
    intro.textContent = local ? VERSUS_INTRO_LOCAL : VERSUS_INTRO_AI;
    hints.hidden = board;
    teamHint.hidden = board || size === '1';
    teamHint.textContent = local ? TEAM_HINT : TEAM_HINT_AI;
    stageHint.hidden = board;
    leadBackdrop(page, f['player']?.value ?? '');
    heroSelectBackdrop(page, f['player']?.value ?? ''); // the hero splash group wins over the team one
    // qa-r124 new 1: say so when the arena is the one kept from the last visit.
    stageHint.textContent = stageHintText(STAGE_BASE_HINT, o.current.stage ?? '', sel(f, 'stage').value);
    for (const r of refreshers) r();
    roster.refresh();
    const empty = roster.empties();
    disableHandingKeys(start, !board && empty > 0, random);
    start.textContent = board ? 'Start' : 'Fight!';
    jump.textContent = board ? 'Jump to Start' : 'Jump to Fight';
    fightHint.hidden = board || empty === 0;
    fightHint.textContent = board ? '' : fightHintText(empty);
    more();
  };
  sync();
  let soloSize = o.soloSize;
  form.addEventListener('change', (e) => {
    // Two players is a 3v3 duel by default (each brings three heroes); the Team select still offers 1v1 and 2v2.
    // The computer fight gets its own size back, unless a size was chosen while two played.
    if (e.target === f['mode']) {
      const size = sel(f, 'size');
      if (sel(f, 'mode').value === 'local') {
        soloSize = size.value;
        size.value = '3';
      } else if (soloSize !== undefined) {
        size.value = soloSize;
        soloSize = undefined;
      }
    } else if (e.target === f['size']) soloSize = undefined;
    // A hero chosen through its (hidden) pulldown counts as picked.
    if (e.target instanceof HTMLSelectElement && (HERO_NAMES as readonly string[]).includes(e.target.name)) roster.confirm(e.target.name);
    sync();
    const board = isBoardOn(form, o.boardOption);
    o.onKeep?.({ values: selectValues(form), mine: roster.mine(), assist: roster.assist(), ...(soloSize === undefined ? {} : { soloSize }), ...(board === undefined ? {} : { board }) });
    if (o.boardOption && e.target instanceof HTMLInputElement && e.target.id === o.boardOption.id) roster.announce(boardAnnouncement(o.boardOption, e.target.checked));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const board = isBoardOn(form, o.boardOption);
    if (board !== true && roster.empties() > 0) return;
    const values = Object.fromEntries(new FormData(form)) as unknown as PickValues;
    o.onStart(board === undefined ? values : { ...values, board });
  });
  page.append(form);
  return page;
}
