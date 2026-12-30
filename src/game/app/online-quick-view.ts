import type { CharacterId } from '@core/index';
import { el } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { withSub } from '@ui/subline';
import '@ui/styles/online-screen.css';
import '@ui/styles/online-ended.css';
import { raceLabel } from '@ui/screens/arcade-versus';
import { keepPick, keptPick } from '@ui/screens/kept-pick';
import { ARCADE_RACES, DEFAULT_PICK, partner2For, partnerFor } from './arcade-pick';
import { ONLINE_LIVE_CLASS } from './online-arena';
import { createPadLeave, LEAVE_PROMPT_ID } from './online-pad-leave';
import { settlePresses } from './settle-presses';
import { releaseTouch } from './touch-controls';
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
  // The second half of a double-click lands on the button that took this one's place: it is no answer.
  b.addEventListener('click', (e) => { if (e.detail <= 1) onClick(); });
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
    // The last choice (the screen is built again each visit), else the usual three; a hero no longer on offer is not shown.
    const was = keptPick('online')?.values[sel.id];
    sel.value = ARCADE_RACES.find((r) => r === was) ?? [DEFAULT_PICK.player, 'pax', 'curomo'][i] ?? DEFAULT_PICK.player;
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

interface MatchMenu {
  menu: HTMLButtonElement;
  setPanel: (open: boolean) => void;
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
  /** Only the player opens or closes the panel: one that a message opened turned a press made at that moment into its opposite. */
  const press = (): boolean => {
    const open = !root.classList.contains('panelOpen');
    setPanel(open);
    return open;
  };
  // Closed with a key: let go of the icon, or the next attack press opens the panel again.
  menu.addEventListener('click', () => { if (!press()) menu.blur(); });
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
  return { menu, setPanel, watchEscape };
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

/**
 * A redraw of the same state (a queue update, a rematch notice) never moves a player who is on a usable control, and no new
 * state takes the keys out of a field being typed in (outside a match, where the field is not on screen).
 */
function keepsFocus(root: HTMLElement, redraw: boolean, live: boolean): boolean {
  const at = document.activeElement;
  if (!(at instanceof HTMLElement) || !root.contains(at) || at.closest('[hidden]') !== null || at.matches(':disabled')) return false;
  return redraw || (!live && at instanceof HTMLInputElement && at.type === 'text');
}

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

  const { menu, setPanel, watchEscape } = matchMenuToggle(root);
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
  let shownState: QuickState | undefined;
  const pick = (): { race: CharacterId; bench: CharacterId[] } => {
    const race = ARCADE_RACES.find((r) => r === sels[0]?.value) ?? DEFAULT_PICK.player;
    const second = partnerFor(race, sels[1]?.value);
    return { race, bench: [second, partner2For(race, second, sels[2]?.value)] };
  };
  // One hero cannot be picked twice: the selects show the team that will play, not the duplicate that was asked for.
  for (const sel of sels) {
    sel.addEventListener('change', () => {
      pick().bench.forEach((hero, i) => { const other = sels[i + 1]; if (other) other.value = hero; });
      keepPick('online', { values: Object.fromEntries(sels.map((s) => [s.id, s.value])), mine: [] });
    });
  }
  /** The words on the status line, kept here: read back from the page they would be the page translator's. */
  let said = '';
  const say = (text: string): void => {
    said = text;
    status.textContent = text;
    status.hidden = text === '' || !failBox.hidden; // an empty status line is a blank box; the alert already says its own text
  };

  return {
    root,
    show(state) {
      const on = controlsFor(state);
      // A finished fight's arena stays on screen: its invisible action buttons must not stay behind as Tab stops.
      if (state !== 'playing') for (const b of root.querySelectorAll<HTMLButtonElement>('button.touchBtn')) { releaseTouch(b); b.remove(); }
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
      const before = shownState;
      shownState = state;
      // So does a second Enter or pad press: a button that newly leads rests first (Cancel after Find, Play again as a fight ends).
      if (before !== undefined && lead !== undefined && lead !== controlsFor(before)[0]) settlePresses(control(lead));
      if (before === undefined && state === 'idle') {
        settlePresses(buttons.quickFind); // a double press on the menu's Online must not start looking for a stranger
        buttons.quickFind.focus({ preventScroll: true }); // the gold action takes the keys, as on the World Tour cards
      } else if (before === undefined) {
        focusHeading(root);
      } else if (lead !== undefined && !padLeave.isOpen && !root.querySelector('[data-keep-focus]:focus-within') && !keepsFocus(root, before === state, live)) {
        if (state === 'matched') sels[0]?.focus();
        // Ready was just pressed: a second press of that key must not reach Leave, which gives the match up. Tab does.
        else if (state !== 'waiting-pick' && state !== 'checking') control(lead).focus();
        else if (document.activeElement !== buttons.quickLeave) focusHeading(root);
      }
    },
    say,
    unsay(text) {
      if (said === text) say('');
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
