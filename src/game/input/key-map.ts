import { Cmd, type Command } from '@core/index';

import {
  actionForCode,
  DEFAULT_BINDINGS,
  GAME_ACTIONS,
  rebind,
  type Bindings,
  type GameAction,
} from '../platform/input/bindings';

export { actionForCode, DEFAULT_BINDINGS, rebind };
export type { Bindings, GameAction };

/** App-level actions: handled by the shell, never sent to the sim. */
export type AppAction = 'pause' | 'mute';
export type CheatAction = 'cheatQ' | 'cheatX' | 'cheatC';

/** Sim command bit(s) per action; slots 3..5 are the character swaps. */
export const ACTION_COMMAND: Readonly<Record<GameAction, Command>> = {
  up: Cmd.up,
  down: Cmd.down,
  left: Cmd.left,
  right: Cmd.right,
  slot1: Cmd.primary,
  slot2: Cmd.secondary,
  slot3: Cmd.swap1,
  slot4: Cmd.swap2,
  slot5: Cmd.swap3,
  capture: Cmd.capture,
  super: Cmd.super,
  dash: Cmd.dash,
  guard: Cmd.guard,
  weather: Cmd.weather,
  charge: Cmd.charge,
  trap: Cmd.trap,
  elemental: Cmd.elemental,
  cleanse: Cmd.cleanse,
  run: Cmd.run,
  // The bench heal chord's own bits (Element + Down), on one key; no sim change.
  benchHeal: Cmd.elemental | Cmd.down,
};

/** The Arcade-only command bits (dash 11, guard 12, super 13, weather 14, charge 15, run 16): every bit from the dash up. */
export const ARCADE_ONLY = Cmd.dash;

/**
 * Trap shares command bit 6 with Capture and the elemental ability bit 10 and Cleanse bit 9 with the fourth and third swaps: both Arcade-only, though
 * their bits are below ARCADE_ONLY.
 */
const arcadeOnly = (a: GameAction): boolean => a === 'trap' || a === 'elemental' || a === 'cleanse' || a === 'benchHeal' || ACTION_COMMAND[a] >= ARCADE_ONLY;

/**
 * The action a held code drives. In Arcade an Arcade-only action that lists the code wins (Trap beats Capture, Cleanse beats Swap 3,
 * which only a Classic party has); outside Arcade this is plain `actionForCode`.
 */
function resolveAction(bindings: Bindings, code: string, arcade: boolean): GameAction | undefined {
  if (arcade) {
    const a = GAME_ACTIONS.find((x) => arcadeOnly(x) && bindings[x].includes(code));
    if (a !== undefined) return a;
  }
  return actionForCode(bindings, code);
}

/** The ability-slot command that throws a hero's Snag (`snagSlot` 0 or 1 from the view; -1 or undefined: the hero has none). */
export function snagCommand(snagSlot: number | undefined): Command {
  return snagSlot === 0 ? Cmd.primary : snagSlot === 1 ? Cmd.secondary : 0;
}

/**
 * Held key codes to a command bitset. Capture is dropped unless `capturable`; in Arcade (bit 6 is Trap there) the Capture key
 * (C) instead presses the Snag slot's command `snagCmd` (0: the hero has no Snag, C does nothing); the other Arcade-only actions are dropped outside Arcade.
 */
export function commandFromHeld(bindings: Bindings, held: ReadonlySet<string>, capturable: boolean, arcade = false, snagCmd: Command = 0): Command {
  let cmd = 0;
  for (const code of held) {
    const a = resolveAction(bindings, code, arcade);
    if (a === undefined) continue;
    if (a === 'capture' && arcade) {
      cmd |= snagCmd;
      continue;
    }
    if (a === 'capture' ? !capturable : !arcade && arcadeOnly(a)) continue;
    cmd |= ACTION_COMMAND[a];
  }
  return cmd;
}

/**
 * The Assist call key (FUN-DESIGN 2.31b): G, the first free key of F, G, Q, T, C (F is fullscreen, Q Guard, T online chat, C Snag; 4 is Tag 2).
 * Not a rebindable action: it works only while no binding claims it, and only in a match with the yAssist flag (the caller passes `on`).
 */
export const ASSIST_KEY = 'KeyG';

/** Cmd.assist while the Assist key is held, `on` (the match has yAssist) and no action is bound to that key; else 0. */
export function assistFromHeld(bindings: Bindings, held: ReadonlySet<string>, on: boolean): Command {
  return on && held.has(ASSIST_KEY) && actionForCode(bindings, ASSIST_KEY) === undefined ? Cmd.assist : 0;
}

export interface KeyInput {
  readonly type: 'down' | 'up' | 'blur';
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly repeat: boolean;
}

export interface KeyState {
  readonly held: ReadonlySet<string>;
}

export type KeyEffect = AppAction | CheatAction;

export const INITIAL_KEY_STATE: KeyState = { held: new Set() };

const CHEATS: Readonly<Record<string, CheatAction>> = { KeyQ: 'cheatQ', KeyX: 'cheatX', KeyC: 'cheatC' };

/** Pure reducer: next held set plus any app or cheat effect (fired once per physical press). */
export function reduceKey(
  state: KeyState,
  input: KeyInput,
  bindings: Bindings,
  cheatsEnabled: boolean,
): { state: KeyState; effect?: KeyEffect } {
  if (input.type === 'blur') return { state: INITIAL_KEY_STATE };
  if (input.type === 'up') {
    // macOS sends no keyup for a key let go while Command is down, so releasing Command releases everything.
    if (isMeta(input.code)) return { state: INITIAL_KEY_STATE };
    if (!state.held.has(input.code)) return { state };
    const held = new Set(state.held);
    held.delete(input.code);
    return { state: { held } };
  }
  // Ctrl, Command and Alt chords are the browser's and the system's; Shift-P and Ctrl-M are ours only without the others.
  const system = input.altKey === true || input.metaKey === true;
  const chord = system || input.ctrlKey;
  if (!chord && input.shiftKey && input.code === 'KeyP') return input.repeat ? { state } : { state, effect: 'pause' };
  if (input.ctrlKey && !system && input.code === 'KeyM') return input.repeat ? { state } : { state, effect: 'mute' };
  const cheat = input.shiftKey && !chord && cheatsEnabled ? CHEATS[input.code] : undefined;
  if (cheat !== undefined) return input.repeat ? { state } : { state, effect: cheat };
  // A screenshot tool can take Command's key-up too: a later press that says it is up drops what was held under it.
  const held = input.metaKey === false && [...state.held].some(isMeta) ? INITIAL_KEY_STATE.held : state.held;
  if (held.has(input.code)) return { state };
  // A browser shortcut (Ctrl+S, Cmd+D, Alt+Left) is not a game press. Ctrl, Command and Alt cannot be bound.
  if (!isMeta(input.code) && (chord || [...held].some(isMeta))) return { state };
  return { state: { held: new Set(held).add(input.code) } };
}

/** A Command (Windows) key. */
export const isMeta = (code: string): boolean => code === 'MetaLeft' || code === 'MetaRight';
