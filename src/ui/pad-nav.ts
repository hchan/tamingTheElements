/**
 * Menus by gamepad (standard mapping): D-pad or left stick moves focus (left and right change a radio group, slider or list),
 * Up and Down also scroll a long page (`pad-scroll.ts`),
 * A activates, B is Escape, LB and RB step through the controls with the hero grid counted as one (the
 * picker's Details and assist chips stay controls of their own). It stands down while
 * something else reads the pad (a fight, the Board, a button capture); on the hero picker `pick-input.ts` keeps D-pad, A and B
 * until focus leaves the grid. Start is never read here.
 * The menus follow whichever pad has a button pressed, which then stays Player 1's (`platform/input/pad-hand.ts`).
 */
import { menuStickThreshold } from '../game/platform/input/pad-bindings';
import { createPressWatch, takeHand } from '../game/platform/input/pad-hand';
import { mayTakeOver, playerTwoSeats } from '../game/platform/input/pad-join';
import { padClaimed } from '../game/platform/input/pad-owner';
import { createPinnedPad, firstPad, type PadSeats, type PadSnapshot } from '../game/platform/input/pad-select';
import { followPads, forgetLostPads, noteDevice, notePadUsed } from '../game/platform/input/pad-used';
import { firstWords } from './dom';
import { scrollFirst } from './pad-scroll';
import { tabStops } from './tab-wrap';

export const REPEAT_DELAY_MS = 400;
export const REPEAT_MS = 150;
/** Presses ignored after a fight (or another pad owner) ends, so a mashed attack button does not choose on the next page. */
export const SETTLE_MS = 500;
/** Sent to the focused control before A or B is carried out there; a screen that is not ready for the press cancels it. */
export const PAD_PRESS_EVENT = 'tte:padpress';

const ROSTER = '.rosterPick';
/** Inside the picker but no part of the grid: the pad's cursor cannot get there, so LB and RB must, and A works them. */
const BESIDE_GRID = '.heroDetails *, .tsAssistPick';
const inGrid = (el: Element): boolean => el.closest(ROSTER) !== null && !el.matches(BESIDE_GRID);
const MOVES = ['up', 'down', 'left', 'right', 'lb', 'rb'] as const;
type Move = (typeof MOVES)[number];
type Name = Move | 'a' | 'b';

const BUTTONS: readonly (readonly [Name, number])[] = [['a', 0], ['b', 1], ['lb', 4], ['rb', 5], ['up', 12], ['down', 13], ['left', 14], ['right', 15]];

function read(pad: PadSnapshot): ReadonlySet<Name> {
  const down = new Set<Name>(BUTTONS.filter(([, i]) => pad.buttons[i]?.pressed === true).map(([n]) => n));
  const x = pad.axes[0] ?? 0;
  const y = pad.axes[1] ?? 0;
  const stick = menuStickThreshold();
  if (x < -stick) down.add('left');
  if (x > stick) down.add('right');
  if (y < -stick) down.add('up');
  if (y > stick) down.add('down');
  return down;
}

/**
 * A fight being built, before its pause dialog exists: its "Loading..." heading, a game host, or Training's arena
 * (`data-fight`, until an error screen replaces the fight).
 */
function loadingFight(doc: Document): boolean {
  const training = doc.querySelector('[data-fight]');
  if (training !== null && training.querySelector('[role="alert"]') === null) return true;
  if (doc.querySelector('#battle > #game') !== null) return true;
  return [...doc.querySelectorAll('#battle > h1')].some((h) => firstWords(h) === 'Loading...');
}

/**
 * A fight live or being built. It keeps its (hidden) pause overlay mounted; online keeps the finished arena behind its end panel,
 * so it says when it is live.
 */
function inFight(doc: Document): boolean {
  if (doc.querySelector('.onlineQuick')) return doc.querySelector('.onlineLive') !== null;
  return doc.getElementById('pauseOverlay') !== null || loadingFight(doc);
}

/**
 * Whether a press may not move Player 1 to another pad here: a two-player picker or results page, or a fight (its own input
 * decides). The Board and the story sit in a fight's host but only claim the pad.
 */
function seatsFixed(doc: Document): boolean {
  if (doc.querySelector('.vsCursor2, [data-two-players]') !== null) return true;
  return inFight(doc) && !(padClaimed() && doc.getElementById('pauseOverlay') === null);
}

/**
 * Where the pad may move: a notice covering the screen (`data-pad-cover`; settled like a page, so a mashed attack button does
 * not press it), else the topmost open dialog (the last in the page), else the page; null while something else reads the pad.
 * `backOnly`: a view still loading with its Back link (app/loading-back.ts), where B is all a pad may press, so a mashed A or
 * d-pad never leaves it.
 */
function scopeOf(doc: Document): { readonly root: HTMLElement; readonly dialog: boolean; readonly backOnly?: boolean } | null {
  const cover = doc.querySelector<HTMLElement>('[data-pad-cover]');
  if (cover) return { root: cover, dialog: false };
  const modal = [...doc.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter((m) => m.closest('[hidden], [inert]') === null).at(-1);
  if (modal) return { root: modal, dialog: true };
  if (padClaimed()) return null;
  if (!inFight(doc)) return { root: doc.body, dialog: false };
  return doc.querySelector('[data-loading-back]') ? { root: doc.body, dialog: false, backOnly: true } : null;
}

const isControl = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el !== el.ownerDocument.body && (el.matches('a[href], button, input, select, textarea, summary') || el.tabIndex >= 0);

/** True when focus is on a control outside the hero picker, so the picker leaves player 1's D-pad, A, B and Y alone. */
export function padOnOtherControls(doc: Document = document): boolean {
  const a = doc.activeElement;
  return isControl(a) && !inGrid(a) && doc.querySelector(ROSTER) !== null;
}

const gridOwns = (root: HTMLElement): boolean =>
  !padOnOtherControls(root.ownerDocument) && tabStops(root).some(inGrid);

/** The tab stops, with the hero grid and team stacks standing as one (what is `BESIDE_GRID` keeps its own). */
function stopsOf(root: HTMLElement, active: Element | null): HTMLElement[] {
  const all = tabStops(root);
  const grid = all.filter(inGrid);
  const entry = grid.find((e) => e === active) ?? grid.find((e) => e.matches('.vsCursor1')) ?? grid.find((e) => e.matches('.heroTile')) ?? grid[0];
  return all.filter((e) => e === entry || !inGrid(e));
}

function show(el: HTMLElement): void {
  el.focus({ focusVisible: true });
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
}

/** `reading` (Up and Down on a page, not LB, RB or a dialog): a long page scrolls before focus would jump past its text. */
function step(root: HTMLElement, by: 1 | -1, reading = false): void {
  const active = root.ownerDocument.activeElement;
  const stops = stopsOf(root, active);
  const at = stops.findIndex((e) => e === active);
  let to = at >= 0 ? stops[(at + by + stops.length) % stops.length] : undefined;
  if (at < 0 && active && active !== root && root.contains(active)) {
    // Focus on a heading or other non-stop: go on from there.
    const after = (e: Element): boolean => (active.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    to = by > 0 ? stops.find(after) : stops.filter((e) => !after(e)).at(-1);
  }
  // `to` went round the end: there is no control further that way.
  if (reading && scrollFirst(root.ownerDocument, at >= 0 ? stops[at + by] : to, by)) return;
  to ??= by > 0 ? stops[0] : stops.at(-1);
  if (to) show(to);
}

function changed(el: HTMLElement): void {
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

const usable = (e: HTMLElement): boolean => !e.matches(':disabled') && e.closest('[hidden], [inert]') === null;

/** The radios that left and right move between, when focus is on one. */
function radioGroup(root: HTMLElement, el: Element | null): HTMLElement[] | null {
  if (el instanceof HTMLInputElement && el.type === 'radio' && el.name !== '') {
    return [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter((r) => r.name === el.name && r.form === el.form && usable(r));
  }
  if (el?.getAttribute('role') !== 'radio') return null;
  const group = el.closest('[role="radiogroup"]');
  return group ? [...group.querySelectorAll<HTMLElement>('[role="radio"]')].filter(usable) : null;
}

function sideways(root: HTMLElement, by: 1 | -1): void {
  const el = root.ownerDocument.activeElement;
  if (el instanceof HTMLInputElement && el.type === 'range') {
    if (by > 0) el.stepUp();
    else el.stepDown();
    changed(el);
    return;
  }
  if (el instanceof HTMLSelectElement) {
    const to = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + by));
    if (to === el.selectedIndex) return;
    el.selectedIndex = to;
    changed(el);
    return;
  }
  const group = radioGroup(root, el);
  if (!group) {
    step(root, by);
    return;
  }
  const next = group[(group.findIndex((r) => r === el) + by + group.length) % group.length];
  if (!next) return;
  show(next);
  next.click();
}

function move(root: HTMLElement, m: Move): void {
  if (m === 'left' || m === 'right') sideways(root, m === 'left' ? -1 : 1);
  else step(root, m === 'up' || m === 'lb' ? -1 : 1, (m === 'up' || m === 'down') && root === root.ownerDocument.body);
}

/** A: the focused control, or with none focused just the first one. */
function activate(root: HTMLElement): void {
  const el = root.ownerDocument.activeElement;
  if (!isControl(el) || !root.contains(el)) {
    step(root, 1);
  } else if (el instanceof HTMLSelectElement) {
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    changed(el);
  } else if (!(el instanceof HTMLInputElement && el.type === 'range')) {
    el.click();
  }
}

/** B: the Escape key, so every screen's own back, cancel and resume rules apply. */
function back(doc: Document): void {
  const el = doc.activeElement;
  // Escape in a list or a text field means something else; the player with a pad means "back". The chat box is the exception:
  // its dock takes the Escape and closes, where on the page it would leave the Online screen.
  const typing = el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button'].includes(el.type));
  const target = el instanceof HTMLElement && (!typing || el.closest('[data-keep-focus]') !== null) ? el : doc.body;
  for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
}

/** The connected pads, or undefined when the browser refuses the read (a permissions policy): then there is nothing to poll. */
function readPads(): readonly (Gamepad | null)[] | undefined {
  try {
    return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
  } catch {
    return undefined;
  }
}

/** Two pads as one: a button down on either, and the stick pushed furthest. */
function either(one: PadSnapshot, two: PadSnapshot): PadSnapshot {
  const buttons = Array.from({ length: Math.max(one.buttons.length, two.buttons.length) }, (_, i) => ({
    pressed: one.buttons[i]?.pressed === true || two.buttons[i]?.pressed === true,
  }));
  const far = (i: number): number => {
    const [a, b] = [one.axes[i] ?? 0, two.axes[i] ?? 0];
    return Math.abs(b) > Math.abs(a) ? b : a;
  };
  return { connected: true, ...(one.index === undefined ? {} : { index: one.index }), axes: [far(0), far(1)], buttons };
}

/**
 * A two-player fight's pause menu (each has a Give up there), loading screen and result page are both players': their two pads,
 * as the fight seats them, work them as one. Read so all through the fight, so a button held as it pauses or ends is no press.
 */
function bothPlayers(pads: readonly (PadSnapshot | null)[]): PadSnapshot | null {
  const seats = playerTwoSeats();
  const [one, two] = [0, 1].map((side) => createPinnedPad(side, seats)(pads));
  return one && two ? either(one, two) : (one ?? two ?? null);
}

/**
 * The pad the menus read: Player 1's (`firstPad`), but a two-player picker's second pad stays Player 2's, also when the first goes away
 * or it comes back under another index (both pins as in a match).
 */
function menuPadOf(doc: Document): (pads: readonly (PadSnapshot | null)[]) => PadSnapshot | null {
  let pins: readonly ReturnType<typeof createPinnedPad>[] | undefined;
  return (pads) => {
    const first = firstPad(pads);
    if (!first) return null;
    if (doc.querySelector('#pauseGiveUpTwo, [data-two-players]') !== null) return bothPlayers(pads) ?? first;
    if (doc.querySelector('.vsCursor2') === null) {
      pins = undefined;
      return first;
    }
    if (!pins) {
      const seats: PadSeats = new Map();
      pins = [createPinnedPad(0, seats), createPinnedPad(1, seats)];
    }
    const [, two] = pins.map((pin) => pin(pads));
    return two ? firstPad(Array.from(pads, (p) => (p?.index === two.index ? null : p))) : first;
  };
}

/**
 * One poll per frame for the menu pad. A and B act on release, and only on the control they were pressed on, so a
 * press never carries over to the next screen. A move runs on the following poll, after the hero picker has read the same press.
 * The poll returns false when the pads cannot be read, so the loop can stop.
 */
export function createPadNav(doc: Document = document): (nowMs: number) => boolean {
  const menuPad = menuPadOf(doc);
  const pressedPads = createPressWatch();
  let held: ReadonlySet<Name> | undefined;
  let heldOn: number | undefined;
  const armed = new Map<Name, Element | null>();
  const repeatAt = new Map<Name, number>();
  let queued: Move | undefined;
  let taken = false;
  let quietUntil = 0;
  const forget = (): void => {
    armed.clear();
    repeatAt.clear();
    queued = undefined;
  };
  return (now) => {
    const pads = readPads();
    if (!pads) return false;
    const fresh = pressedPads(pads);
    for (const p of fresh) if (p.button && !seatsFixed(doc) && mayTakeOver(p.pad)) takeHand(p.pad);
    followPads(pads, fresh);
    const pad = menuPad(pads);
    if (!pad) {
      held = undefined;
      forget();
      return true;
    }
    // Another pad than last time: nothing the last one held or armed carries over, also when it was pulled out mid-press.
    const switched = pad.index !== heldOn;
    const takenUp = switched && fresh.some((p) => p.pad.index === pad.index);
    if (switched) forget();
    heldOn = pad.index;
    // Buttons already down at the first sight of a pad are not presses; on one just taken up, they are this press.
    const was = takenUp ? new Set<Name>() : switched ? undefined : held;
    held = read(pad);
    const pressing = held.size > 0 || pad.buttons.some((b) => b.pressed);
    if (pressing) notePadUsed();
    const scope = scopeOf(doc);
    // A press in a menu, not in a fight or a dialog over one (where the pad may be a friend's).
    if (pressing && scope && !scope.dialog) noteDevice('pad');
    if (!scope || scope.backOnly) taken = true;
    if (!scope || !was) {
      forget();
      return true;
    }
    if (scope.backOnly) {
      // Armed on null, so only a B pressed here goes back, and one held on into the next page does nothing there.
      queued = undefined;
      if (!held.has('b')) {
        if (armed.get('b') === null && armed.delete('b')) back(doc);
      } else if (!was.has('b')) armed.set('b', null);
      return true;
    }
    if (taken && !scope.dialog) quietUntil = now + SETTLE_MS;
    taken = false;
    if (queued) move(scope.root, queued);
    queued = undefined;
    if (now < quietUntil && !scope.dialog) return true;
    const mine = !gridOwns(scope.root);
    for (const m of MOVES) {
      if (!held.has(m)) {
        repeatAt.delete(m);
        continue;
      }
      if (!mine && m !== 'lb' && m !== 'rb') continue;
      const due = repeatAt.get(m);
      if (!was.has(m)) repeatAt.set(m, now + REPEAT_DELAY_MS);
      else if (due !== undefined && now >= due) repeatAt.set(m, now + REPEAT_MS);
      else continue;
      queued = m;
    }
    for (const b of ['a', 'b'] as const) {
      if (held.has(b)) {
        if (!was.has(b) && mine) armed.set(b, doc.activeElement);
        continue;
      }
      if (!armed.has(b)) continue;
      const on = armed.get(b);
      armed.delete(b);
      if (on !== doc.activeElement) continue;
      if (on?.dispatchEvent(new Event(PAD_PRESS_EVENT, { cancelable: true })) === false) continue;
      if (b === 'a') activate(scope.root);
      else back(doc);
    }
    return true;
  };
}

/** A key that shows the player is at the keyboard: not typing in a field, a browser shortcut or Escape (B sends that, above). */
function noteKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape' || /^F\d/.test(e.key)) return;
  if (e.target instanceof Element && e.target.matches('textarea, input:not([type="radio"], [type="checkbox"], [type="range"])')) return;
  noteDevice('keys');
}

/** Polls every frame where the browser has the Gamepad API, and notes menu keys. Returns the remover. */
export function installPadNav(doc: Document = document): () => void {
  if (typeof navigator.getGamepads !== 'function' || typeof requestAnimationFrame !== 'function') return () => undefined;
  const poll = createPadNav(doc);
  // A key or a click on a page that is no fight: the player has gone on without any pad that is gone.
  const wentOn = (): void => { if (!seatsFixed(doc)) forgetLostPads(); };
  let raf = 0;
  const tick = (now: number): void => {
    raf = requestAnimationFrame(tick);
    if (!poll(now)) cancelAnimationFrame(raf);
  };
  raf = requestAnimationFrame(tick);
  doc.addEventListener('keydown', noteKey, true);
  for (const type of ['keydown', 'pointerdown']) doc.addEventListener(type, wentOn, true);
  return () => {
    cancelAnimationFrame(raf);
    doc.removeEventListener('keydown', noteKey, true);
    for (const type of ['keydown', 'pointerdown']) doc.removeEventListener(type, wentOn, true);
  };
}
