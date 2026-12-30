/** Pure key-binding model: defaults, validation, conflict detection and (de)serialisation. No DOM, no Phaser. */
import { SAVE_KEY } from '../storage/save-store';
import { layoutLabel } from './key-layout';

/** Gameplay actions a key can be bound to. */
export const GAME_ACTIONS = [
  'up',
  'down',
  'left',
  'right',
  'slot1',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
  'capture',
  'super',
  'dash',
  'guard',
  'weather',
  'charge',
  'trap',
  'elemental',
  'cleanse',
  'run',
  'benchHeal',
] as const;
export type GameAction = (typeof GAME_ACTIONS)[number];

/** Bindings map an action to `KeyboardEvent.code` values. */
export type Bindings = Readonly<Record<GameAction, readonly string[]>>;

export const DEFAULT_BINDINGS: Bindings = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  slot1: ['Digit1', 'Space'],
  slot2: ['Digit2', 'Enter'],
  // Tag 1 and Tag 2 close the number row (9, 0); hero slots are 1, 2 and 3 (the signature trap), then Weather, Super, Guard, Dash, Charge.
  slot3: ['Digit9'],
  slot4: ['Digit0'],
  // slot5 swaps in a fourth hero, which only a Classic party has; every menu fight reads it as Cleanse (same command bit).
  slot5: ['Backslash'],
  capture: ['KeyC'],
  // Arcade only (key-map drops it in Classic). Plain X: Shift-X stays the tester cheat.
  // The numbered action row (Trap 3, Weather 4, Super 5, Guard 6, Dash 7, Charge 8, then Tag 9 / Tag 2 0) adds a DigitN alternate
  // to each Arcade action; the letter keys stay as the primary.
  super: ['KeyX', 'Digit5'],
  // Arcade only too (FUN-DESIGN 2.7, 2.8). Plain Q: Shift-Q stays the tester cheat.
  dash: ['KeyE', 'Digit7'],
  guard: ['KeyQ', 'Digit6'],
  // Arcade only (FUN-DESIGN 2.14): calls the weather of the fighter's element.
  weather: ['KeyR', 'Digit4'],
  // Arcade only (FUN-DESIGN 2.17): the melee Charge. H, because F is the fullscreen toggle.
  charge: ['KeyH', 'Digit8'],
  // Arcade only (WP 39): the Trap, hero slot 3 on the number row. Z, because F is the fullscreen toggle.
  // Shares the sim's command bit 6 with Capture, which Arcade does not have (key-map reads it as Trap there only).
  trap: ['KeyZ', 'Digit3'],
  // Arcade only (FUN-DESIGN 2.24): the elemental ability. V next to Z X C; Minus after Digit0, as the digit row is full.
  // Shares the sim's command bit 10 with the fourth swap, which Arcade (three heroes at most) never has.
  elemental: ['KeyV', 'Minus'],
  // Arcade only (ideas/done/elemental-cleanse.md): the common Cleanse, clearing your own bad statuses. Equal, next to Minus.
  // Shares the sim's command bit 9 with the third swap, which Arcade (three heroes at most) never has.
  cleanse: ['Equal'],
  // Arcade only (ideas/done/run-away-run-towards.md): Run Away (ranged) / Run Towards (melee). Backquote; Tab also runs in a live match (keyboard-agent `tabRun`, not a binding: Tab stays reserved).
  run: ['Backquote'],
  // Arcade only (ideas/done/bench-heal-dedicated-key.md): the bench heal as one key, the same command bits as the Element + Down chord. Every letter is taken, so BracketLeft.
  benchHeal: ['BracketLeft'],
};

export const ACTION_LABELS: Readonly<Record<GameAction, string>> = {
  up: 'Move Up',
  down: 'Move Down',
  left: 'Move Left',
  right: 'Move Right',
  slot1: 'Primary Ability',
  slot2: 'Secondary Ability',
  slot3: 'Tag 1',
  slot4: 'Tag 2',
  slot5: 'Cleanse (extra key)',
  capture: 'Snag',
  super: 'Super',
  dash: 'Dash',
  guard: 'Guard',
  weather: 'Weather',
  charge: 'Charge',
  trap: 'Trap',
  elemental: 'Element',
  cleanse: 'Cleanse',
  run: 'Run Away / Run Towards',
  benchHeal: 'Bench Heal',
};

/** Keys that can never be bound: they drive the browser or the app shell. */
export const RESERVED_CODES: ReadonlySet<string> = new Set([
  'Escape',
  'Tab',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
  'ContextMenu',
  // Fullscreen toggle (presentation.ts) is hard-wired to F.
  'KeyF',
  // What a browser reports for a key it cannot name: every such key would be this one binding.
  'Unidentified',
  // A keyboard's page keys: each press would leave or reload the fight.
  'BrowserBack',
  'BrowserForward',
  'BrowserRefresh',
  'BrowserStop',
  'BrowserSearch',
  'BrowserFavorites',
  'BrowserHome',
  // The browser's own keys (help, find, reload, address bar, fullscreen, dev tools): the fight does not block them.
  ...Array.from({ length: 12 }, (_, i) => `F${String(i + 1)}`),
]);

const CODE_SHAPE = /^[A-Za-z0-9]{1,24}$/;

export function isBindableCode(code: string): boolean {
  return CODE_SHAPE.test(code) && !RESERVED_CODES.has(code);
}

/**
 * A browser or system shortcut (Ctrl+R, Cmd+L, Alt+Left): while a capture is open it is not the new key, and the browser
 * keeps it. A modifier pressed on its own is not one (the capture refuses it in words).
 */
export function isShortcut(e: { readonly code: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): boolean {
  return (e.ctrlKey || e.metaKey || e.altKey) && !/^(Control|Meta|Alt)/.test(e.code);
}

/**
 * Human label for a `KeyboardEvent.code`: `KeyW` -> `W`, `Digit1` -> `1`, `ArrowUp` -> `Up`. A letter or punctuation key is named
 * by what the player's keyboard layout prints on it, when known (AZERTY `KeyQ` -> `A`), else by the US name.
 */
export function codeLabel(code: string): string {
  const printed = layoutLabel(code);
  if (printed !== undefined) return printed;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5);
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  if (code === 'Backquote') return '`';
  if (code === 'Slash') return '/';
  if (code === 'Backslash') return '\\';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  if (code === 'Semicolon') return ';';
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code === 'Quote') return "'";
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  // The extra keys of a Japanese keyboard, named by what is printed on them.
  if (code === 'IntlRo') return 'Ro';
  if (code === 'IntlYen') return '¥';
  // Keys that are only ever named when a capture refuses them.
  const modifier = /^(Shift|Control|Alt|Meta)(Left|Right)$/.exec(code);
  if (modifier) return `${modifier[2] ?? ''} ${modifier[1] === 'Meta' ? 'Command/Windows' : (modifier[1] ?? '')}`;
  // Media, volume, launch and browser keys as words: `MediaPlayPause` -> `Media Play Pause`, `AudioVolumeUp` -> `Volume Up`.
  if (/^(Media|AudioVolume|Volume|Launch|CapsLock|ContextMenu|Browser)/.test(code)) return code.replace(/^Audio/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return code;
}

/** The number key each Arcade action wears on its box (FUN-DESIGN 2.17); Element wears the key after 0 (Minus, shown as -) while it is bound, else its first key. */
const ARCADE_DIGIT: Readonly<Partial<Record<GameAction, number>>> = { super: 5, guard: 6, dash: 7, weather: 4, charge: 8, trap: 3 };

/**
 * The one key name an action wears on its action-bar box, and so in every hint that names it (the first-run card reads this too, so the two cannot drift).
 * The numbered action row (3 Trap, 4 Weather, 5 Super, 6 Guard, 7 Dash, 8 Charge, 9 Tag, 0 Tag 2): a box wears its number while that number key is bound to it, else its first key.
 */
export function actionKeyLabel(bindings: Bindings, action: GameAction): string | undefined {
  const digit = ARCADE_DIGIT[action];
  const keys = bindings[action];
  const numberKey = digit !== undefined ? `Digit${String(digit)}` : action === 'elemental' ? 'Minus' : action === 'cleanse' ? 'Equal' : undefined;
  // The number only labels a box on the default letter layout; under a preset whose primary is another letter (J K L ...), that letter is the name.
  const wearsNumber = numberKey !== undefined && keys.includes(numberKey) && keys[0] === DEFAULT_BINDINGS[action][0];
  const code = wearsNumber ? numberKey : keys[0];
  return code === undefined ? undefined : codeLabel(code);
}

/** `actionKeyLabel`, or the word `unbound` for hint text when the action has no key. */
export const actionKeyOrUnbound = (b: Bindings, a: GameAction): string => actionKeyLabel(b, a) ?? 'unbound';


/** The action a code is bound to, if any. */
export function actionForCode(bindings: Bindings, code: string): GameAction | undefined {
  return GAME_ACTIONS.find((a) => bindings[a].includes(code));
}

/** Rebinds one action to exactly `codes`. A code can drive one action, so it is removed from all others. */
export function rebind(bindings: Bindings, action: GameAction, codes: readonly string[]): Bindings {
  const out = {} as Record<GameAction, readonly string[]>;
  for (const a of GAME_ACTIONS) out[a] = a === action ? [...codes] : bindings[a].filter((c) => !codes.includes(c));
  return out;
}

type BindResult =
  | { readonly ok: true; readonly bindings: Bindings }
  | { readonly ok: false; readonly reason: 'reserved' }
  | { readonly ok: false; readonly reason: 'conflict'; readonly with: GameAction };

/** Maximum keys per action: a primary and an alternate. */
export const SLOTS_PER_ACTION = 2;

function withSlot(keys: readonly string[], slot: number, code: string): string[] {
  const next = [...keys];
  const held = next.indexOf(code);
  // The code already sits in the other slot of this action: swap the two instead of dropping the old key.
  if (held >= 0 && held !== slot && slot < next.length) {
    next[held] = next[slot] as string;
    next[slot] = code;
    return next;
  }
  while (next.length < slot) next.push(code);
  next[slot] = code;
  return next.filter((c, i) => next.indexOf(c) === i);
}

/**
 * Binds `code` to `slot` (0 primary, 1 alternate) of `action`. Fails on reserved keys and on a code that
 * already drives a different action (conflict detection); the caller may then call `rebind` to steal it.
 */
export function tryBind(bindings: Bindings, action: GameAction, slot: number, code: string): BindResult {
  if (!isBindableCode(code)) return { ok: false, reason: 'reserved' };
  const owner = GAME_ACTIONS.find((a) => a !== action && bindings[a].includes(code));
  if (owner !== undefined && owner !== action) return { ok: false, reason: 'conflict', with: owner };
  return { ok: true, bindings: rebind(bindings, action, withSlot(bindings[action], slot, code)) };
}

/** Moves `code` to `action` even though another action had it; the other action keeps its remaining keys. */
export function bindSteal(bindings: Bindings, action: GameAction, slot: number, code: string): Bindings {
  return rebind(bindings, action, withSlot(bindings[action], slot, code));
}

/** Removes the alternate key (slot 1) of an action; the primary can only be replaced, never cleared. */
export function clearAlternate(bindings: Bindings, action: GameAction): Bindings {
  return rebind(bindings, action, bindings[action].slice(0, 1));
}

/**
 * Fighting-game layout (Key Bindings preset): move with the left hand, attack with the right on the home and top rows
 * (J K L, U I O) instead of the number row. Space and Enter stay as alternates for the two attacks.
 */
export const SF_PRESET_BINDINGS: Bindings = {
  ...DEFAULT_BINDINGS,
  slot1: ['KeyJ', 'Space'],
  slot2: ['KeyK', 'Enter'],
  // Tag on the row under the attacks (N M; the comma beside them is slot5, the spare Cleanse), Trap beside Super, Element and Cleanse on the right hand too; the number row stays as the alternate.
  slot3: ['KeyN', 'Digit9'],
  slot4: ['KeyM', 'Digit0'],
  slot5: ['Comma', 'Backslash'],
  dash: ['KeyL', 'Digit7'],
  guard: ['KeyI', 'Digit6'],
  super: ['KeyO', 'Digit5'],
  weather: ['KeyU', 'Digit4'],
  charge: ['KeyH', 'Digit8'],
  trap: ['KeyP', 'Digit3'],
  elemental: ['KeyY', 'Minus'],
  cleanse: ['Semicolon', 'Equal'],
};

export function resetBindings(): Bindings {
  return DEFAULT_BINDINGS;
}

/** True when `a` and `b` bind the same codes in the same order for every action. */
export function sameBindings(a: Bindings, b: Bindings): boolean {
  return GAME_ACTIONS.every((x) => a[x].length === b[x].length && a[x].every((c, i) => c === b[x][i]));
}

/** What to write into the save: nothing when the bindings are the defaults. */
export function bindingsToSave(bindings: Bindings): Record<string, string[]> | undefined {
  if (sameBindings(bindings, DEFAULT_BINDINGS)) return undefined;
  const out: Record<string, string[]> = {};
  for (const a of GAME_ACTIONS) out[a] = [...bindings[a]];
  out[BINDINGS_VERSION_KEY] = [BINDINGS_VERSION];
  return out;
}

/** Marker inside the stored record (not an action): its presence means the keys were written against the current default map. */
const BINDINGS_VERSION_KEY = '_v';
const BINDINGS_VERSION = '2';

/** The default keys before the 2026-12-12 remap (trap 3, weather 4, super 5, guard 6, dash 7, charge 8, Tag 9/0); only actions whose default changed. */
export const OLD_DEFAULT_BINDINGS: Readonly<Partial<Record<GameAction, readonly string[]>>> = {
  slot3: ['Digit3'],
  slot4: ['Digit4'],
  slot5: ['Digit5'],
  super: ['KeyX', 'Digit9'],
  guard: ['KeyQ', 'Digit8'],
  weather: ['KeyR', 'Digit6'],
  charge: ['KeyH', 'Digit5'],
  trap: ['KeyZ', 'Digit0'],
};

function sameList(a: unknown, b: readonly string[]): boolean {
  return Array.isArray(a) && a.length === b.length && b.every((c, i) => a[i] === c);
}

/**
 * One-time migration of a stored record without the version marker: each action whose list equals its OLD default becomes the NEW default;
 * custom lists are kept, and so is an old default whose new keys custom lists all hold (the action would lose its key). Returns the migrated record and the migrated actions (parseBindings gives their keys the lowest claim priority, so a custom key wins a collision).
 * A record that carries the marker is returned untouched, so migrating twice is a no-op.
 */
export function migrateBindings(raw: Record<string, unknown>): { readonly src: Record<string, unknown>; readonly migrated: ReadonlySet<string> } {
  const migrated = new Set<string>();
  if (BINDINGS_VERSION_KEY in raw) return { src: raw, migrated };
  const src: Record<string, unknown> = { ...raw, [BINDINGS_VERSION_KEY]: [BINDINGS_VERSION] };
  const isOld = (a: GameAction): boolean => sameList(raw[a], OLD_DEFAULT_BINDINGS[a] ?? []);
  const held = new Set<unknown>(GAME_ACTIONS.flatMap((a) => (!isOld(a) && Array.isArray(raw[a]) ? (raw[a] as unknown[]) : [])));
  for (const a of GAME_ACTIONS) {
    if (OLD_DEFAULT_BINDINGS[a] !== undefined && isOld(a) && DEFAULT_BINDINGS[a].some((c) => !held.has(c))) {
      src[a] = [...DEFAULT_BINDINGS[a]];
      migrated.add(a);
    }
  }
  return { src, migrated };
}

/**
 * Sanitises whatever the save holds. Unknown actions, non-strings, reserved or malformed codes and codes
 * already claimed by an earlier action are dropped; an action left with no key falls back to its default
 * (unless that default is claimed, in which case the action stays unbound, `[]`, exactly like an action the save does not
 * name, such as one added after it was written; a Key Bindings steal can leave an action empty, and the player's other keys
 * must survive a reload).
 */
export function parseBindings(raw: unknown): Bindings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return DEFAULT_BINDINGS;
  const { src, migrated } = migrateBindings(raw as Record<string, unknown>);
  const taken = new Set<string>();
  const out = {} as Record<GameAction, readonly string[]>;
  // Custom lists claim their keys before migrated defaults, so a custom key wins a collision with a new default.
  for (const a of [...GAME_ACTIONS.filter((x) => !migrated.has(x)), ...GAME_ACTIONS.filter((x) => migrated.has(x))]) {
    const list = Array.isArray(src[a]) ? (src[a] as unknown[]) : [];
    const keys: string[] = [];
    for (const c of list) {
      if (typeof c !== 'string' || !isBindableCode(c) || keys.includes(c)) continue;
      if (taken.has(c)) continue;
      if (keys.length < SLOTS_PER_ACTION) keys.push(c);
    }
    for (const c of keys) taken.add(c);
    out[a] = keys;
  }
  for (const a of GAME_ACTIONS) {
    if (out[a].length > 0) continue;
    const fallback = DEFAULT_BINDINGS[a].filter((c) => !taken.has(c));
    if (fallback.length === 0) continue;
    out[a] = fallback;
    for (const c of fallback) taken.add(c);
  }
  return out;
}

let current: Bindings = DEFAULT_BINDINGS;

/** The bindings in force; set at start-up from the save and by the Key Bindings screen. */
export function getBindings(): Bindings {
  return current;
}

export function setBindings(next: Bindings): void {
  current = next;
}

/** The key record of a stored save, as text; undefined when the text is no save. */
function storedKeys(text: string | null): string | undefined {
  try {
    const save = JSON.parse(text ?? '{}') as { keyBindings?: unknown } | null;
    return save === null ? undefined : JSON.stringify(save.keyBindings ?? null);
  } catch {
    return undefined;
  }
}

/**
 * A second tab's rebind, so this tab's keys and its next rebind start from it. Only a changed key record counts: any other
 * save from that tab leaves this tab's keys alone (a rebind that could not be stored here applies for the session).
 */
function onStored(e: { readonly key: string | null; readonly oldValue: string | null; readonly newValue: string | null }): void {
  if (e.key !== SAVE_KEY || e.newValue === null) return;
  const now = storedKeys(e.newValue);
  if (now !== undefined && now !== storedKeys(e.oldValue)) current = parseBindings(JSON.parse(now));
}
// globalThis and optional: there is no page in the no-DOM test projects, which import this module.
(globalThis as { addEventListener?: (type: 'storage', fn: typeof onStored) => void }).addEventListener?.('storage', onStored);
