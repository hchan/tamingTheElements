/**
 * Gamepad button rebinding model: one row per rebindable action, each with a default standard-mapping button and the
 * player's override (the command each row sends lives in src/game/input/gamepad.ts, so the menu never pulls in core). Pure apart from the device-local store
 * (`tte.padBindings` in localStorage, like the touch layout: a presentation choice, never the sim-side save).
 */
interface PadRow {
  readonly id: string;
  readonly label: string;
  /** Default standard-mapping button index. */
  readonly def: number;
}

/**
 * Defaults mirror DEFAULT_PAD / ARCADE_PAD in src/game/input/gamepad.ts (src/game/input/pad-bindings.test.ts pins that).
 * A row is named for what its button does in a match from the menu (ARCADE_PAD), as the Help table names it.
 */
export const PAD_ROWS: readonly PadRow[] = [
  { id: 'primary', label: 'Primary Ability', def: 0 },
  { id: 'secondary', label: 'Secondary Ability', def: 1 },
  { id: 'capture', label: 'Trap', def: 3 },
  { id: 'swap1', label: 'Tag 1', def: 4 },
  { id: 'swap2', label: 'Dash', def: 5 },
  { id: 'swap3', label: 'Guard', def: 6 },
  { id: 'swap4', label: 'Super', def: 7 },
  { id: 'weather', label: 'Weather', def: 2 },
  { id: 'charge', label: 'Charge', def: 11 },
  { id: 'elemental', label: 'Element', def: 10 },
  { id: 'cleanse', label: 'Cleanse', def: 8 },
  { id: 'run', label: 'Run Away / Run Towards', def: 16 },
  { id: 'up', label: 'Move Up', def: 12 },
  { id: 'down', label: 'Move Down', def: 13 },
  { id: 'left', label: 'Move Left', def: 14 },
  { id: 'right', label: 'Move Right', def: 15 },
  { id: 'benchHeal', label: 'Bench Heal', def: 17 },
  { id: 'pause', label: 'Pause', def: 9 },
];

/** A, B, LB, RB and the d-pad work an open menu (ui/pad-nav): Pause rebound to one of them is left to the menu there. */
export const isPadMenuButton = (button: number): boolean => [0, 1, 4, 5, 12, 13, 14, 15].includes(button);

/** Row id to the button index the player chose; absent rows keep their default. */
export type PadOverrides = Readonly<Record<string, number>>;

export const PAD_MAX_BUTTON = 31;
const NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right', 'Home'];

/** Words for a standard-mapping button index (`Button 17` beyond the standard set, `Button ?` for a non-index). */
export function padButtonLabel(index: number): string {
  if (!Number.isInteger(index) || index < 0) return 'Button ?';
  return NAMES[index] ?? `Button ${String(index)}`;
}

export function padButtonFor(o: PadOverrides, id: string): number {
  const own = Object.hasOwn(o, id) ? o[id] : undefined;
  return own ?? PAD_ROWS.find((r) => r.id === id)?.def ?? 0;
}

function rowLabel(id: string): string {
  return PAD_ROWS.find((r) => r.id === id)?.label ?? id;
}

/** The row currently on `button`, if any (other than `except`). */
export function padOwner(o: PadOverrides, button: number, except: string): string | undefined {
  return PAD_ROWS.find((r) => r.id !== except && padButtonFor(o, r.id) === button)?.id;
}

export interface PadBindResult {
  readonly overrides: PadOverrides;
  /** Label of the action that was on the button and took this action's old button instead. */
  readonly swappedWith?: string;
}

function prune(o: Record<string, number>): PadOverrides {
  const out: Record<string, number> = {};
  for (const r of PAD_ROWS) {
    const v = o[r.id];
    if (v !== undefined && v !== r.def) out[r.id] = v;
  }
  return out;
}

/** Puts `button` on row `id`. A button drives one action: its previous owner gets the button `id` gave up (a swap). */
export function padBind(o: PadOverrides, id: string, button: number): PadBindResult {
  // Out of range buttons would work this session but be dropped by parsePadOverrides on reload.
  if (!Number.isInteger(button) || button < 0 || button > PAD_MAX_BUTTON) return { overrides: o };
  const old = padButtonFor(o, id);
  if (old === button) return { overrides: o };
  const owner = padOwner(o, button, id);
  const next: Record<string, number> = { ...o, [id]: button };
  if (owner !== undefined) next[owner] = old;
  return { overrides: prune(next), ...(owner !== undefined ? { swappedWith: rowLabel(owner) } : {}) };
}

export function isDefaultPad(o: PadOverrides): boolean {
  return Object.keys(o).length === 0;
}

/** Sanitises stored data: unknown rows, non-integers, out-of-range and clashing buttons are dropped (first row wins). */
export function parsePadOverrides(raw: unknown): PadOverrides {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const r of PAD_ROWS) {
    const v = src[r.id];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= PAD_MAX_BUTTON) out[r.id] = v;
  }
  // A row added after the save has no stored value and takes its default; a stored override already on that button
  // (saved before the row existed) gives way, so one new row never costs the player every rebind.
  // A row that gives way goes back to its default, which another stored override may sit on (the other half of a swap).
  for (let dropped = true; dropped; ) {
    dropped = false;
    const unstored = new Set(PAD_ROWS.filter((r) => out[r.id] === undefined).map((r) => r.def));
    for (const r of PAD_ROWS) {
      const v = out[r.id];
      if (v !== undefined && unstored.has(v)) dropped = Reflect.deleteProperty(out, r.id);
    }
  }
  // Every action must end on its own button (swaps keep that true); a map that does not is discarded whole.
  const used = PAD_ROWS.map((r) => padButtonFor(out, r.id));
  return new Set(used).size === used.length ? prune(out) : {};
}

export const PAD_BINDINGS_KEY = 'tte.padBindings';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | undefined {
  try {
    // globalThis, not window: tests/ (a no-DOM project) type-check this module through src/ui/screens/help-controls.
    return (globalThis as { localStorage?: Store }).localStorage;
  } catch {
    return undefined;
  }
}

export function readPadOverrides(store: Store | undefined = defaultStore()): PadOverrides {
  try {
    const raw = store?.getItem(PAD_BINDINGS_KEY);
    return raw === null || raw === undefined ? {} : parsePadOverrides(JSON.parse(raw));
  } catch {
    return {};
  }
}

/** False when nothing was written. */
export function writePadOverrides(o: PadOverrides, store: Store | undefined = defaultStore()): boolean {
  try {
    store?.setItem(PAD_BINDINGS_KEY, JSON.stringify(o));
    return store !== undefined;
  } catch {
    return false; // private mode or quota: the choice just lasts until reload
  }
}

let current: PadOverrides | null = null;

/** The active overrides (read from the store once, then cached: the game polls this every frame). */
export function getPadOverrides(): PadOverrides {
  current ??= readPadOverrides();
  return current;
}

/** Makes `o` the active overrides; `persist` also writes them to the device store. False when that write failed. */
export function setPadOverrides(o: PadOverrides, persist = false): boolean {
  current = o;
  return !persist || writePadOverrides(o);
}

/** Stick deadzone choices (fraction of full deflection). The default is DEFAULT_PAD's 0.4 (gamepad.test.ts pins that). */
export const PAD_DEADZONE_DEFAULT = 0.4;
export const PAD_DEADZONE_MIN = 0.1;
export const PAD_DEADZONE_MAX = 0.8;
export const PAD_DEADZONE_KEY = 'tte.padDeadzone';

/** Clamps to the allowed range and rounds to hundredths; anything not a finite number is the default. */
export function clampDeadzone(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return PAD_DEADZONE_DEFAULT;
  return Math.round(Math.min(PAD_DEADZONE_MAX, Math.max(PAD_DEADZONE_MIN, v)) * 100) / 100;
}

export function readPadDeadzone(store: Store | undefined = defaultStore()): number {
  try {
    const raw = store?.getItem(PAD_DEADZONE_KEY);
    return raw === null || raw === undefined ? PAD_DEADZONE_DEFAULT : clampDeadzone(JSON.parse(raw));
  } catch {
    return PAD_DEADZONE_DEFAULT;
  }
}

/** False when nothing was written. */
export function writePadDeadzone(v: number, store: Store | undefined = defaultStore()): boolean {
  try {
    store?.setItem(PAD_DEADZONE_KEY, JSON.stringify(clampDeadzone(v)));
    return store !== undefined;
  } catch {
    return false; // private mode or quota: the choice just lasts until reload
  }
}

let currentDeadzone: number | null = null;

/** The active stick deadzone (read from the store once, then cached: the game polls this every frame). */
export function getPadDeadzone(): number {
  currentDeadzone ??= readPadDeadzone();
  return currentDeadzone;
}

export function setPadDeadzone(v: number, persist = false): boolean {
  currentDeadzone = clampDeadzone(v);
  return !persist || writePadDeadzone(currentDeadzone);
}

/** A second tab's change: forget the cached choice, so it is read again and this tab's next rebind starts from it. */
function onStored({ key }: { readonly key: string | null }): void {
  if (key === PAD_BINDINGS_KEY) current = null;
  if (key === PAD_DEADZONE_KEY) currentDeadzone = null;
}
// globalThis and optional, as `defaultStore`: there is no page in the no-DOM test projects.
(globalThis as { addEventListener?: (type: 'storage', fn: typeof onStored) => void }).addEventListener?.('storage', onStored);

/** How far the stick goes before a menu counts it: further than in a fight, and never short of the player's own deadzone. */
export function menuStickThreshold(): number {
  return Math.max(0.6, getPadDeadzone());
}
