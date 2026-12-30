/**
 * Picker input for the two-player hero picker: keyboard and gamepad, mapped to side-based handlers.
 * Same rules as the arcade-versus onKey and pad poll: P1 WASD / Space / Q / E, P2 IJKL / U / O / P;
 * pad D-pad or stick moves, A(0) picks, B(1) cancels, Y(3) random, Start(9) fights; Player 1's
 * pad (`firstPad`) is P1 and the next one P2 (pinned to its Gamepad.index, as in the match; a pad that comes back keeps its side), edge-triggered. Escape leaves. Leaf module: no pick-model, no screen imports.
 */
import { menuStickThreshold } from '../../game/platform/input/pad-bindings';
import { forgetJoinedPad } from '../../game/platform/input/pad-join';
import { createPinnedPad, type PadSeats, type PadSnapshot } from '../../game/platform/input/pad-select';
import { padOnOtherControls } from '../pad-nav';

export type Side = 0 | 1;

export interface PickInputHandlers {
  move(side: Side, dx: number, dy: number): void;
  pick(side: Side): void;
  cancel(side: Side): void;
  random(side: Side): void;
  fight(): void;
  escape(): void;
}

type Act = 'up' | 'down' | 'left' | 'right' | 'pick' | 'cancel' | 'random';

const KEYS: readonly Readonly<Record<string, Act>>[] = [
  { KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', Space: 'pick', KeyQ: 'cancel', KeyE: 'random' },
  { KeyI: 'up', KeyJ: 'left', KeyK: 'down', KeyL: 'right', KeyU: 'pick', KeyO: 'cancel', KeyP: 'random' },
];

/** Arrows move Player 1 only from a hero tile: they move heroes in a fight too, and on a tile they would only scroll the page. */
const TILE_ARROWS: Readonly<Record<string, Act>> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };

const BTN_A = 0;
const BTN_B = 1;
const BTN_Y = 3;
const BTN_START = 9;
const DPAD_UP = 12;
const DPAD_DOWN = 13;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;

function isMove(a: Act): boolean {
  return a === 'up' || a === 'down' || a === 'left' || a === 'right';
}

function dispatch(h: PickInputHandlers, side: Side, a: Act): void {
  if (a === 'up') h.move(side, 0, -1);
  else if (a === 'down') h.move(side, 0, 1);
  else if (a === 'left') h.move(side, -1, 0);
  else if (a === 'right') h.move(side, 1, 0);
  else if (a === 'pick') h.pick(side);
  else if (a === 'cancel') h.cancel(side);
  else h.random(side);
}

function isFormTarget(t: EventTarget | null): boolean {
  if (t instanceof HTMLSelectElement || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return true;
  // A <summary> (the "Keys for two players" fold) and editable text keep their own keys, Space included.
  if (!(t instanceof HTMLElement)) return false;
  const ce = t.getAttribute('contenteditable');
  return t.tagName === 'SUMMARY' || t.isContentEditable || (ce !== null && ce !== 'false');
}

/** A team-stack row or grid tile is a button, but Space there picks from the cursor (the cursor follows focus; a row must not remove its hero). */
function isPickTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && t.closest('.tsRow, .heroTile') !== null;
}

function makeKeyHandler(h: PickInputHandlers): (e: KeyboardEvent) => void {
  return (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const t = e.target;
    if (isFormTarget(t)) return;
    if (e.code === 'Escape') {
      if (!e.repeat) h.escape();
      return;
    }
    const arrow = t instanceof HTMLElement && t.closest('.heroTile') !== null ? TILE_ARROWS[e.code] : undefined;
    for (const side of [0, 1] as const) {
      const a = KEYS[side]?.[e.code] ?? (side === 0 ? arrow : undefined);
      if (!a) continue;
      // A focused button or link keeps Space: the native click does the pick.
      if (a === 'pick' && (t instanceof HTMLButtonElement || t instanceof HTMLAnchorElement) && !isPickTarget(t)) return;
      e.preventDefault();
      if (e.repeat && !isMove(a)) return;
      dispatch(h, side, a);
      return;
    }
  };
}

function padStates(pad: PadSnapshot): [string, boolean][] {
  const ax = pad.axes[0] ?? 0;
  const ay = pad.axes[1] ?? 0;
  const down = (b: number): boolean => pad.buttons[b]?.pressed === true;
  const stick = menuStickThreshold();
  return [
    ['up', down(DPAD_UP) || ay < -stick],
    ['down', down(DPAD_DOWN) || ay > stick],
    ['left', down(DPAD_LEFT) || ax < -stick],
    ['right', down(DPAD_RIGHT) || ax > stick],
    ['pick', down(BTN_A)],
    ['cancel', down(BTN_B)],
    ['random', down(BTN_Y)],
    ['fight', down(BTN_START)],
  ];
}

function makePadPoll(h: PickInputHandlers): () => void {
  const held = new Map<string, boolean>();
  const read = (): readonly (Gamepad | null)[] => {
    try {
      return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    } catch {
      return []; // refused by a permissions policy (the game framed in another page): keys and mouse still work
    }
  };
  // Buttons already down at creation (carried over from the previous screen) count as held.
  const initial = read();
  const seats: PadSeats = new Map();
  const slots = [createPinnedPad(0, seats), createPinnedPad(1, seats)] as const;
  const seen = new Set<Side>();
  const gone = new Set<Side>();
  const hold = (side: Side, pad: PadSnapshot): void => {
    seen.add(side);
    for (const [name, on] of padStates(pad)) held.set(`${String(side)}${name}`, on);
  };
  for (const side of [0, 1] as const) {
    const pad = slots[side](initial);
    if (pad) hold(side, pad);
  }
  return () => {
    const pads = read();
    for (const side of [0, 1] as const) {
      const pad = slots[side](pads);
      if (!pad) {
        if (seen.has(side)) gone.add(side);
        continue;
      }
      // A pad new to this side (first listed, or plugged back) appears with the button that woke it down: no pick or fight.
      if (gone.delete(side) || !seen.has(side)) {
        hold(side, pad);
        continue;
      }
      // Player 1's pad on a control outside the picker (Fight, an option) belongs to the menu keys (pad-nav); Start still fights.
      const elsewhere = side === 0 && padOnOtherControls();
      for (const [name, on] of padStates(pad)) {
        const k = `${String(side)}${name}`;
        if (on && held.get(k) !== true && (name === 'fight' || !elsewhere)) {
          if (name === 'fight') h.fight();
          else dispatch(h, side, name as Act);
        }
        held.set(k, on);
      }
    }
  };
}

/** Start listening (document keydown plus a requestAnimationFrame pad poll). Returns off(). */
export function create(handlers: PickInputHandlers): () => void {
  // New teams, new seats: a friend who joined a fight by pad does not carry that pad into the next pick.
  forgetJoinedPad();
  const onKey = makeKeyHandler(handlers);
  const poll = makePadPoll(handlers);
  let live = true;
  let raf = 0;
  const tick = (): void => {
    if (!live) return;
    poll();
    raf = requestAnimationFrame(tick);
  };
  // Space on a row or tile would click it on keyup (removing the hero); the pick already ran on keydown.
  const onUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && isPickTarget(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onUp);
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
  return () => {
    live = false;
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keyup', onUp);
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
  };
}
