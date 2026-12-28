import type { CharacterId } from '@core/index';
import { el } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { withSub } from '@ui/subline';
import '@ui/styles/online-screen.css';
import '@ui/styles/online-ended.css';
import { raceLabel } from '@ui/screens/arcade-versus';
import { ARCADE_RACES, DEFAULT_PICK, partner2For, partnerFor } from './arcade-pick';
import { ONLINE_LIVE_CLASS } from './online-arena';
import { createPadLeave, LEAVE_PROMPT_ID } from './online-pad-leave';
import { controlsFor, ONLINE_INTRO, type ControlId, type QuickState } from './online-quick-model';

/** Id of the failure notice box. */
export const QUICK_FAILURE_ID = 'quickFailure';

/** Id of the status line. */
export const QUICK_STATUS_ID = 'quickStatus';
/** Id of the screen root, the panel the match menu icon controls. */
const QUICK_PANEL_ID = 'quickPanel';
/** Id of the back button. */
export const QUICK_BACK_ID = 'quickBack';

/**
 * DOM of the Online quick-match screen. No logic of its own beyond which controls show in which state (`controlsFor`); the
 * controller (online-quick.ts) owns the words and the network. Every control has a stable id for tests and e2e.
 */
interface QuickHandlers {
  readonly find: () => void;
  readonly cancel: () => void;
  readonly ready: () => void;
  readonly retry: () => void;
  readonly reload: () => void;
  readonly again: () => void;
  readonly leave: () => void;
  readonly report: () => void;
}

export interface QuickView {
  readonly root: HTMLElement;
  show(state: QuickState): void;
  say(text: string): void;
  /** Clears the status line only while it still reads `text` (another message since then stays). */
  unsay(text: string): void;
  /** The failure box (role=alert); empty text hides it. */
  fail(text: string): void;
  link(text: string): void;
  /** Shows or hides the desync "Save report" button. */
  reportButton(visible: boolean): void;
  /** Shows "Find a new opponent" (the pick screen waited long); the next `show` hides it again. */
  offerNew(): void;
  /** The three chosen heroes, as the pick form shows them. */
  pick(): { race: CharacterId; bench: CharacterId[] };
  /** Which of the picked controls are locked after Ready. */
  lockPick(locked: boolean): void;
}

type Weight = 'onlinePrimary' | 'onlineQuiet' | '';

function button(id: string, label: string, onClick: () => void, weight: Weight = ''): HTMLButtonElement {
  const b = el('button', `menuButton onlineBig ${weight}`.trim(), label);
  b.type = 'button';
  b.id = id;
  b.addEventListener('click', onClick);
  return b;
}

type ButtonId = Exclude<ControlId, 'quickPick' | 'quickLink' | 'quickBack'>;

function buildPicker(): { picker: HTMLElement; sels: HTMLSelectElement[] } {
  const picker = el('div');
  picker.id = 'quickPick';
  const sels = ['Your hero 1', 'Your hero 2', 'Your hero 3'].map((text, i) => {
    const row = el('div', 'settingsOption');
    const lab = el('label', undefined, text);
    const sel = el('select');
    sel.id = `quickRace${String(i + 1)}`;
    lab.htmlFor = sel.id;
    for (const r of ARCADE_RACES) {
      const o = el('option', undefined, raceLabel(r));
      o.value = r;
      sel.append(o);
    }
    sel.value = [DEFAULT_PICK.player, 'pax', 'curomo'][i] ?? DEFAULT_PICK.player;
    row.append(lab, ' ', sel);
    picker.append(row);
    return sel;
  });
  return { picker, sels };
}

function buildButtons(h: QuickHandlers): Record<ButtonId, HTMLButtonElement> {
  return {
    quickFind: button('quickFind', 'Find an opponent', h.find, 'onlinePrimary'),
    quickCancel: button('quickCancel', 'Cancel', h.cancel, 'onlineQuiet'),
    quickReady: button('quickReady', 'Ready', h.ready, 'onlinePrimary'),
    quickRetry: button('quickRetry', 'Try again', h.retry),
    quickReload: button('quickReload', 'Reload', h.reload),
    quickAgain: button('quickAgain', 'Play again', h.again, 'onlinePrimary'),
    quickLeave: button('quickLeave', 'Leave', h.leave, 'onlineQuiet'),
  };
}

/** A press this soon after a message opened the panel by itself was meant to open it, not to close it. */
const PRESS_MEANT_OPEN_MS = 600;

interface MatchMenu {
  menu: HTMLButtonElement;
  setPanel: (open: boolean) => void;
  /** Opens the panel for a message; `closeFor` with the same text closes it again, unless the player has used the menu since. */
  openFor: (text: string) => void;
  closeFor: (text: string) => void;
  watchEscape: (live: boolean) => void;
}

/** In a match the controls fold into this icon (like the chat dock): the arena fills the screen as in Play; the icon opens or closes the panel. */
function matchMenuToggle(root: HTMLElement): MatchMenu {
  const menu = el('button', 'onlineMenuToggle', '≡');
  menu.type = 'button';
  menu.id = 'quickMenu';
  menu.setAttribute('aria-label', 'Match menu');
  menu.setAttribute('aria-expanded', 'false');
  root.id = QUICK_PANEL_ID;
  menu.setAttribute('aria-controls', QUICK_PANEL_ID);
  menu.hidden = true;
  const setPanel = (open: boolean): void => {
    root.classList.toggle('panelOpen', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  let opened = ''; // the message that opened the panel by itself: taking it down closes the panel again
  let openedAt = 0;
  const openFor = (text: string): void => {
    if (!root.classList.contains('panelOpen')) {
      opened = text;
      openedAt = performance.now();
    }
    setPanel(true);
  };
  const closeFor = (text: string): void => {
    if (opened === text) setPanel(false);
    opened = '';
  };
  /** The player's own press (icon or Escape). From here on the panel is theirs, so no message closes it. */
  const press = (): boolean => {
    const justOpened = opened !== '' && performance.now() - openedAt < PRESS_MEANT_OPEN_MS;
    const open = justOpened || !root.classList.contains('panelOpen');
    opened = '';
    setPanel(open);
    return open;
  };
  menu.addEventListener('click', press);
  // Space and Enter are attacks: a focused icon would open the panel again on the next one. Tab still reaches it.
  menu.addEventListener('mousedown', (e) => {
    e.preventDefault();
    menu.blur();
  });
  // In a live match Escape opens and closes this panel. Left to the router it is Back, which drops the match with no question,
  // and Escape is what pauses a local fight, so players press it. Capture: the router listens on the document too.
  const onKey = (e: KeyboardEvent): void => {
    if (!root.isConnected) {
      document.removeEventListener('keydown', onKey, true); // the screen was left without a last show()
      return;
    }
    if (e.key !== 'Escape') return;
    // The chat dock and the gamepad's Leave prompt close themselves.
    if ((e.target instanceof Element && e.target.closest('#chatDock') !== null) || document.getElementById(LEAVE_PROMPT_ID) !== null) return;
    e.preventDefault();
    if (e.repeat) return;
    const open = press();
    // Closing hands the keys back to the fight.
    if (open) menu.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  };
  const watchEscape = (live: boolean): void => {
    if (live) document.addEventListener('keydown', onKey, true);
    else document.removeEventListener('keydown', onKey, true);
  };
  return { menu, setPanel, openFor, closeFor, watchEscape };
}

function byControl(id: ControlId, picker: HTMLElement, link: HTMLElement, back: HTMLElement, buttons: Record<ButtonId, HTMLButtonElement>): HTMLElement {
  if (id === 'quickPick') return picker;
  if (id === 'quickLink') return link;
  if (id === QUICK_BACK_ID) return back;
  return buttons[id];
}

function buildNotices(): { heading: HTMLElement; intro: HTMLElement; status: HTMLElement; failBox: HTMLElement; link: HTMLElement } {
  const heading = el('h1', 'heading', 'Online');
  const intro = el('p', 'onlineIntro', ONLINE_INTRO);
  const status = el('p');
  status.id = QUICK_STATUS_ID;
  status.setAttribute('role', 'status');
  const failBox = el('p', 'onlineFail');
  failBox.id = QUICK_FAILURE_ID;
  failBox.setAttribute('role', 'alert');
  failBox.hidden = true;
  const link = el('p', 'onlineChip');
  link.id = 'quickLink';
  return { heading, intro, status, failBox, link };
}

const ALL_CONTROLS: ControlId[] = ['quickFind', 'quickCancel', 'quickPick', 'quickReady', 'quickRetry', 'quickReload', 'quickAgain', 'quickLeave', 'quickBack', 'quickLink'];

export function createQuickView(h: QuickHandlers): QuickView {
  const root = el('div', 'menuPage onlineScreen onlineQuick');
  const { heading, intro, status, failBox, link } = buildNotices();

  const { picker, sels } = buildPicker();
  const buttons = buildButtons(h);
  const report = button('quickReport', 'Save report', h.report);
  report.hidden = true;
  const newOne = button('quickNewOpponent', 'Find a new opponent', h.find);
  newOne.hidden = true;
  const back = el('a', 'menuLink', 'Back');
  back.setAttribute('href', '#main');
  back.id = QUICK_BACK_ID;

  const { menu, setPanel, openFor, closeFor, watchEscape } = matchMenuToggle(root);
  const padLeave = createPadLeave(root, h.leave);

  const subs = [
    withSub(buttons.quickFind, 'quickFind', 'Find an opponent', 'Starts the search'),
    withSub(buttons.quickReady, 'quickReady', 'Ready', 'When your three heroes are set'),
    withSub(buttons.quickAgain, 'quickAgain', 'Play again', 'Another match'),
  ];

  const control = (id: ControlId): HTMLElement => byControl(id, picker, link, back, buttons);
  const all = ALL_CONTROLS;

  root.append(menu, heading, intro, status, failBox, link, picker, report, buttons.quickFind, buttons.quickCancel, buttons.quickReady, buttons.quickRetry, buttons.quickReload, buttons.quickAgain, newOne, buttons.quickLeave, back, ...subs);
  for (const id of all) control(id).hidden = true;
  let first = true;
  const pick = (): { race: CharacterId; bench: CharacterId[] } => {
    const race = ARCADE_RACES.find((r) => r === sels[0]?.value) ?? DEFAULT_PICK.player;
    const second = partnerFor(race, sels[1]?.value);
    return { race, bench: [second, partner2For(race, second, sels[2]?.value)] };
  };
  // One hero cannot be picked twice: the selects show the team that will play, not the duplicate that was asked for.
  for (const sel of sels) {
    sel.addEventListener('change', () => {
      pick().bench.forEach((hero, i) => { const other = sels[i + 1]; if (other) other.value = hero; });
    });
  }
  const say = (text: string): void => {
    status.textContent = text;
    status.hidden = text === '' || !failBox.hidden; // an empty status line is a blank box; the alert already says its own text
    if (text !== '' && root.classList.contains(ONLINE_LIVE_CLASS)) openFor(text); // a message in a match (opponent gone, link lost) must not hide in the folded panel
  };

  return {
    root,
    show(state) {
      const on = controlsFor(state);
      for (const id of all) control(id).hidden = !on.includes(id);
      newOne.hidden = true;
      const live = state === 'playing';
      if (!live || !root.classList.contains(ONLINE_LIVE_CLASS)) setPanel(false); // stopArena drops the live class before show('ended'), so compare against the state, not only the class
      root.classList.toggle(ONLINE_LIVE_CLASS, live);
      root.classList.toggle('onlineEnded', state === 'ended');
      menu.hidden = !live;
      padLeave.watch(live);
      watchEscape(live);
      intro.hidden = live; // the intro line would push the arena down in a match
      if (state === 'matched') for (const s of sels) s.disabled = false;
      buttons.quickReady.disabled = false;
      const lead = on[0];
      if (first) {
        first = false;
        focusHeading(root);
      } else if (lead !== undefined && !padLeave.isOpen && !root.querySelector('[data-keep-focus]:focus-within')) {
        const target = state === 'matched' ? sels[0] : control(lead);
        target?.focus();
      }
    },
    say,
    unsay(text) {
      if (status.textContent !== text) return;
      say('');
      closeFor(text);
    },
    fail(text) {
      failBox.textContent = text;
      failBox.hidden = text === '';
      status.hidden = text !== '' || status.textContent === ''; // the alert already says it; the status line would print the same text twice
    },
    link(text) {
      link.textContent = text;
    },
    reportButton(visible) {
      report.hidden = !visible;
    },
    offerNew() {
      newOne.hidden = false;
    },
    pick,
    lockPick(locked) {
      for (const s of sels) s.disabled = locked;
      buttons.quickReady.disabled = locked;
    },
  };
}
