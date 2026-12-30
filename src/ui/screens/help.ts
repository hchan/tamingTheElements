import { FIRE_BLAST_FALLOFF, FIRE_BLAST_NAME, SNAG_NAME } from '@core/menu-index';
import { announceLater, asWritten, el, statusEl } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { SNAG_WORDS } from '../../game/platform/cleanse-info';
import { getPrefs } from '../../game/platform/a11y/prefs';
import { getTutorialDone } from '../../game/platform/tutorial-setting';
import { getBindings, type Bindings } from '../../game/platform/input/bindings';
import { followConnection, reloadAdvice, reloadButton } from '../../game/platform/reload-advice';
import { retryLoad } from '../../game/platform/retry-load';
import { dismissKeysMovedNote, keysMovedNoteDue, keysMovedText } from '../../game/platform/input/keys-moved-note';
import { assistKeyFree, controlSections, gamepadNote } from './help-controls';
import {
  ARENA_HAZARD_INTRO,
  ARENA_HAZARD_SAFETY,
  ARENA_HAZARDS,
  ARENA_NOTES,
  ARENA_PATCHES,
  ARENA_PATCH_INTRO,
  ARENA_SHAPES,
  KEY_WORDS,
  lessons,
  MODES_COPY,
  PRACTICE_COPY,
  pickerSteps,
  actionBarKeys,
} from './help-guide';
import { followKeys, swapEach } from './follow-save';
import { helpBackdrop } from './help-backdrop';
import { movesBody } from './help-moves';
import type { Screen } from './screen';
import '../styles/help.css';
import '../styles/help-backdrop.css';

export interface HelpLink {
  readonly label: string;
  readonly route: string;
}

/** The player-facing help pages; the old menu entries live here now (routes unchanged for deep links). */
export const HELP_LINKS: readonly HelpLink[] = [
  { label: 'Key Bindings', route: 'keyBindings' },
  { label: 'Guide', route: 'guide' },
  { label: 'Practice', route: 'tutorial' },
  { label: 'Training', route: 'training' },
  { label: 'Wiki', route: 'wiki' },
  { label: 'Watch the story', route: 'storyMode' },
  { label: 'About', route: 'about' },
];

/** Small label above the page-link chips, so they read as a second group apart from the Jump to chips. */
const HELP_MORE_LABEL = 'More help';

/** One plain line under the heading: what is here and how to read it. */
export const HELP_INTRO = 'How to fight, the keys and the arena, one short idea at a time. Open a section to read it.';

/** The page-link chips; `done` is the Practice-finished flag, passed in so this stays pure. */
export function helpLinkList(done: boolean): HTMLUListElement {
  const list = el('ul', 'helpLinks');
  for (const l of HELP_LINKS) {
    const li = el('li');
    li.dataset.route = l.route;
    const a = el('a', 'menuButton clickable', l.label);
    a.setAttribute('href', `#${l.route}`);
    li.append(a);
    // A finished Practice keeps a Done chip (the flag lives in localStorage, so it survives a reload).
    if (l.route === 'tutorial') {
      const chip = el('span', 'helpDoneChip', done ? 'Done' : 'Start here');
      chip.setAttribute('data-testid', done ? 'practiceDone' : 'practiceStart');
      // Done stays inside the link (existing layout); the nudge sits beside it so the link text stays "Practice".
      if (done) a.append(' ', chip);
      else li.append(chip);
    }
    list.append(li);
  }
  return list;
}

export function helpScreen(): Screen {
  let node: HTMLElement | null = null;
  let offTab: (() => void) | null = null;
  return {
    mount(container) {
      node = el('div', 'menuPage');
      const title = el('h1', 'heading', 'Help');
      title.id = 'helpTitle';
      // The page runs thousands of pixels; a Back link only at the foot meant a long scroll to leave (QA r30).
      const backTop = el('a', 'menuLink helpBackTop', 'Back');
      backTop.setAttribute('href', '#main');
      // Back and the title share one header row (the Back link used to sit orphaned on its own row under the title).
      const head = el('header', 'helpHead');
      head.append(backTop, title);
      helpBackdrop(head);
      node.append(head);
      const list = helpLinkList(getTutorialDone());
      node.append(el('p', 'helpIntro', HELP_INTRO), jumpNav(), el('p', 'helpMoreLabel', HELP_MORE_LABEL), list);
      // Order: fight first, then the keys, then the team, then the extras. Two columns on wide screens (CSS), one on phones.
      // The lessons sit above the columns, not spanning them: WebKit painted the closed headings over a `column-span: all` panel.
      const cols = el('div', 'helpColumns');
      cols.append(controlsSection(), pickerSection(), movesSection(), modesSection(), boardSection(), arenaSection());
      node.append(howToFight(), cols);
      const back = el('a', 'menuLink', 'Back');
      back.setAttribute('href', '#main');
      node.append(back);
      container.append(node);
      const page = node;
      followKeys(page, () => { redrawKeys(page); });
      offTab = installTabWrap(() => node);
    },
    unmount() {
      offTab?.();
      offTab = null;
      node?.remove();
      node = null;
    },
  };
}

/** The key names, rewritten where they stand: open sections, buttons and the keyboard stay. */
function redrawKeys(page: HTMLElement): void {
  swapEach(page, howToFight(), '.helpLessons ol.helpSteps, .helpBar, .helpGamepadNote');
  swapEach(page, controlsSection(), '.helpControlsTable');
  const moved = page.querySelector('.helpKeysMoved')?.firstChild;
  if (moved) moved.textContent = keysMovedText(getBindings());
}

/** In-page jump targets. Buttons, not `#id` anchors: the hash router owns location.hash, so an anchor would leave the page. */
export const HELP_CONTROLS_HEADING_ID = 'helpControlsHeading';
const HELP_SECTIONS: readonly { readonly label: string; readonly id: string }[] = [
  { label: 'How to fight', id: 'helpLessonsHeading' },
  { label: 'Controls', id: HELP_CONTROLS_HEADING_ID },
  { label: 'Choosing your heroes', id: 'helpPickerHeading' },
  { label: 'Moves', id: 'helpMovesHeading' },
  { label: 'Ways to play', id: 'helpModesHeading' },
  { label: 'The Board', id: 'helpBoardHeading' },
  { label: 'Reading the arena', id: 'helpArenaHeading' },
];

function focusHeading(t: HTMLElement): void {
  const calm = getPrefs().reduceMotion;
  t.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  // A section heading hands focus to its <summary>, so Enter and Space open and close it; the page title has none.
  const sum = t.closest('summary');
  if (!sum) t.setAttribute('tabindex', '-1');
  (sum ?? t).focus({ preventScroll: true });
}

function jumpNav(): HTMLElement {
  const nav = el('nav', 'helpJump helpJumpGrid');
  nav.setAttribute('aria-label', 'On this page');
  nav.append(el('span', 'helpJumpLabel', 'Jump to'));
  for (const s of HELP_SECTIONS) {
    const b = el('button', 'helpJumpBtn clickable', s.label);
    b.setAttribute('type', 'button');
    b.dataset.target = s.id;
    b.addEventListener('click', () => {
      const t = document.getElementById(s.id);
      if (!t) return;
      const d = t.closest('details');
      if (d) d.open = true;
      focusHeading(t);
    });
    nav.append(b);
  }
  return nav;
}

/** One collapsible section: `section > details > summary > h2`, then the body and a Back to top button. */
function collapsible(cls: string, id: string, title: string, open: boolean, body: readonly Node[]): HTMLElement {
  const sec = el('section', cls);
  sec.setAttribute('aria-labelledby', id);
  const d = el('details');
  d.open = open;
  const sum = el('summary', 'helpSummary');
  const h = el('h2', 'heading', title);
  h.id = id;
  sum.append(h);
  const top = el('button', 'helpTop clickable', 'Back to top');
  top.setAttribute('type', 'button');
  // Identical "Back to top" buttons: name each by its section (visible text stays first, WCAG label-in-name).
  top.setAttribute('aria-label', `Back to top, from ${title}`);
  top.addEventListener('click', () => {
    const t = document.getElementById('helpTitle');
    if (t) focusHeading(t);
  });
  d.append(sum, ...body, top);
  sec.append(d);
  return sec;
}

/** A key as a chip; a symbol key also carries its word as a tooltip. */
function keyChip(k: string): HTMLElement {
  const kbd = asWritten(el('kbd', undefined, k));
  const w = KEY_WORDS[k];
  if (w) kbd.title = w;
  return kbd;
}

/** The one-time note that the number keys moved; Got it (or leaving the card) dismisses it for good. */
function movedNote(b: Bindings): HTMLElement {
  const note = el('p', 'helpKeysMoved', keysMovedText(b));
  const ok = el('button', 'helpKeysMovedOk', 'Got it');
  ok.type = 'button';
  ok.addEventListener('click', () => {
    dismissKeysMovedNote();
    // The focused button is about to leave the DOM; park focus on the section's summary, not <body>.
    document.getElementById('helpLessonsHeading')?.closest('summary')?.focus({ preventScroll: true });
    note.remove();
  });
  note.append(' ', ok);
  return note;
}

/** First lessons: the fight loop as a numbered list, then the numbered action bar. */
function howToFight(b: Bindings = getBindings()): HTMLElement {
  const body: Node[] = [];
  if (keysMovedNoteDue()) body.push(movedNote(b));
  const ol = el('ol', 'helpSteps');
  for (const l of lessons(undefined, assistKeyFree(b))) {
    const li = el('li');
    li.append(el('strong', undefined, `${l.title}. `), l.text);
    ol.append(li);
  }
  body.push(ol, el('h3', undefined, 'The action bar'));
  body.push(el('p', undefined, 'Press the key shown on a box to use it.'));
  const bar = el('ul', 'helpBar');
  for (const k of actionBarKeys(b)) {
    const li = el('li');
    if (k.alt !== undefined) {
      li.append(keyChip(k.alt));
      const aw = KEY_WORDS[k.alt];
      if (aw) li.append(el('span', 'srOnly', ` (${aw})`));
      li.append(' / ');
    }
    li.append(keyChip(k.key));
    const w = KEY_WORDS[k.key];
    if (w) li.append(el('span', 'srOnly', ` (${w})`));
    li.append(` ${k.name}`);
    bar.append(li);
  }
  body.push(bar, el('p', 'helpGamepadNote', gamepadNote()));
  return collapsible('helpPanel helpLessons', 'helpLessonsHeading', 'How to fight', true, body);
}

/** The menu entries in words, plus teams and the Snag rope. */
function modesSection(): HTMLElement {
  const body: Node[] = MODES_COPY.map((t) => el('p', undefined, t));
  const practice = el('p', 'helpPracticeLink');
  const pa = el('a', 'clickable', 'Practice');
  pa.setAttribute('href', '#tutorial');
  practice.append(pa, PRACTICE_COPY.slice('Practice'.length));
  body.push(practice);
  body.push(el('p', undefined, `${SNAG_NAME} (some heroes): ${SNAG_WORDS}`));
  body.push(el('p', undefined, `${FIRE_BLAST_NAME} (Sindarosa): ${FIRE_BLAST_FALLOFF}`));
  return collapsible('helpPanel helpModes', 'helpModesHeading', 'Ways to play', false, body);
}

/** Every hero's ability names, one collapsible entry per hero. */
function movesSection(): HTMLElement {
  return collapsible('helpPanel helpMoves', 'helpMovesHeading', 'Moves', false, movesBody());
}

/** The Board toggle's rules; the text arrives with its own chunk (help-board). */
function boardSection(): HTMLElement {
  const body = el('div');
  void retryLoad(() => import('./help-board')).then(
    (m) => { body.append(...m.helpBoardBody()); },
    () => {
      const failed = statusEl('p');
      const words = 'This part could not load. Reload the page.';
      announceLater(failed, reloadAdvice(words));
      followConnection(failed, words);
      body.append(failed, reloadButton());
    },
  );
  return collapsible('helpPanel helpBoard', 'helpBoardHeading', 'The Board', false, [body]);
}

/** Shapes, floor patches, badges, weather and meters. */
function arenaSection(): HTMLElement {
  const ul = el('ul', 'helpSteps');
  for (const t of ARENA_PATCHES) ul.append(el('li', undefined, t));
  const hazards = el('ul', 'helpSteps');
  for (const t of ARENA_HAZARDS) hazards.append(el('li', undefined, t));
  const body: Node[] = [el('p', undefined, ARENA_SHAPES), el('p', undefined, ARENA_PATCH_INTRO), ul, ...ARENA_NOTES.map((t) => el('p', undefined, t)), ...ARENA_HAZARD_INTRO.map((t) => el('p', undefined, t)), hazards, ...ARENA_HAZARD_SAFETY.map((t) => el('p', undefined, t))];
  return collapsible('helpPanel helpArena', 'helpArenaHeading', 'Reading the arena', false, body);
}

/** Picking a team, including taking a hero back out. */
function pickerSection(): HTMLElement {
  const ol = el('ol', 'helpSteps');
  for (const t of pickerSteps()) ol.append(el('li', undefined, t));
  return collapsible('helpPanel helpPicker', 'helpPickerHeading', 'Choosing your heroes', false, [ol]);
}

/** The Controls section of Help: one captioned table per input method (text only, so no colour-only cues). */
function controlsSection(b: Bindings = getBindings()): HTMLElement {
  const body: Node[] = [el('p', undefined, 'Player 1 keys follow your Key Bindings. In a two-player fight, keys Player 2 uses are off for Player 1.')];
  for (const s of controlSections(b)) {
    const table = el('table', 'helpControlsTable');
    table.append(el('caption', undefined, s.title));
    const head = el('tr');
    for (const t of s.heads ?? ['Action', 'Input']) {
      const th = el('th', undefined, t);
      th.setAttribute('scope', 'col');
      head.append(th);
    }
    const thead = el('thead');
    thead.append(head);
    const tbody = el('tbody');
    for (const r of s.rows) {
      const tr = el('tr');
      const th = el('th', undefined, r.action);
      th.setAttribute('scope', 'row');
      const td = el('td');
      if (r.chips && r.chips.length > 0) {
        r.chips.forEach((k, i) => {
          if (i > 0) td.append(' or ');
          td.append(keyChip(k));
          const w = KEY_WORDS[k];
          if (w) td.append(` (${w})`);
        });
      } else td.append(r.keys);
      tr.append(th, td);
      tbody.append(tr);
    }
    table.append(thead, tbody);
    body.push(table);
  }
  return collapsible('helpControls', HELP_CONTROLS_HEADING_ID, 'Controls', false, body);
}
