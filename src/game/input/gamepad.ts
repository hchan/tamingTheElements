import { Cmd, type Command } from '@core/index';
import { PAD_ROWS, getPadDeadzone, getPadOverrides, padButtonFor, type PadOverrides } from '../platform/input/pad-bindings';

/** The part of the Gamepad API the mapping needs (`navigator.getGamepads()` entries satisfy it). */
export interface PadSnapshot {
  readonly connected?: boolean;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
}

/** Standard-mapping button indices (https://w3c.github.io/gamepad/#remapping). */
export const PadButton = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  start: 9,
  dpadUp: 12,
  dpadDown: 13,
  dpadLeft: 14,
  dpadRight: 15,
} as const;

export interface PadConfig {
  /** Stick deflection below this is ignored. */
  readonly deadzone: number;
  /** Command bit per button index; Capture is dropped unless the target is capturable. */
  readonly buttons: Readonly<Record<number, Command>>;
  /** Button index that toggles pause (an app effect, never a sim command). */
  readonly pauseButton: number;
  /** True for the partner game's pad (its Y is Trap, never gated like Capture). */
  readonly arcade?: boolean;
}

/**
 * Keyed by the PadButton indices written as numbers: `[PadButton.a]` keeps an object lookup per key in the bundle
 * (rolldown inlines constants, not object members), which the size budget cannot afford. gamepad.test.ts checks every
 * key against PadButton.
 */
export const DEFAULT_PAD: PadConfig = {
  deadzone: 0.4,
  buttons: {
    0: Cmd.primary, // A
    1: Cmd.secondary, // B
    3: Cmd.capture, // Y
    4: Cmd.swap1, // LB
    5: Cmd.swap2, // RB
    6: Cmd.swap3, // LT
    7: Cmd.swap4, // RT
    12: Cmd.up, // d-pad
    13: Cmd.down,
    14: Cmd.left,
    15: Cmd.right,
  },
  pauseButton: 9, // Start
};

/**
 * Arcade pad: RT starts the super (FUN-DESIGN 2.5), RB dashes (2.7) and LT guards (2.8) instead of the fourth, second
 * and third swap (an Arcade team has one partner, tagged on LB, the first swap), and X (free in Classic) calls the
 * weather (2.14), a press of the right stick (R3) charges (2.17) and of the left stick (L3) casts the elemental ability, Back (the view button) the Cleanse
 * (2.24, bit 10, the fourth swap's, which RT no longer sends here) and Home (button 16, the only standard button left) toggles Run Away / Run Towards (2.29; the Arena's refusal notice reads the bit, so a stunned or rooted press says why); Classic keeps DEFAULT_PAD.
 */
export const ARCADE_PAD: PadConfig = {
  ...DEFAULT_PAD,
  arcade: true,
  // RT, RB, LT, X, R3, Y (Trap shares Capture's bit 6), L3, Back, Home
  buttons: { ...DEFAULT_PAD.buttons, 7: Cmd.super, 5: Cmd.dash, 6: Cmd.guard, 2: Cmd.weather, 11: Cmd.charge, 3: Cmd.trap, 10: Cmd.elemental, 8: Cmd.cleanse, 16: Cmd.run, 17: Cmd.elemental | Cmd.down },
};

/** Per rebindable row: the command bit it sends in the one-hero game and in the partner game (undefined: not there). */
const ROW_CMDS: Readonly<Record<string, readonly [Command | undefined, Command | undefined]>> = {
  primary: [Cmd.primary, Cmd.primary],
  secondary: [Cmd.secondary, Cmd.secondary],
  capture: [Cmd.capture, Cmd.trap],
  swap1: [Cmd.swap1, Cmd.swap1],
  swap2: [Cmd.swap2, Cmd.dash],
  swap3: [Cmd.swap3, Cmd.guard],
  swap4: [Cmd.swap4, Cmd.super],
  weather: [undefined, Cmd.weather],
  charge: [undefined, Cmd.charge],
  elemental: [undefined, Cmd.elemental],
  cleanse: [undefined, Cmd.cleanse],
  run: [undefined, Cmd.run],
  // The bench heal chord (Element + Down on one button), as key-map.ts benchHeal does; partner game only.
  benchHeal: [undefined, Cmd.elemental | Cmd.down],
  up: [Cmd.up, Cmd.up],
  down: [Cmd.down, Cmd.down],
  left: [Cmd.left, Cmd.left],
  right: [Cmd.right, Cmd.right],
};

/** Button index to command for one game kind, with the overrides applied. */
export function padButtonsFor(o: PadOverrides, arcade: boolean): Record<number, Command> {
  const out: Record<number, Command> = {};
  for (const r of PAD_ROWS) {
    const bit = ROW_CMDS[r.id]?.[arcade ? 1 : 0];
    if (bit !== undefined) out[padButtonFor(o, r.id)] = bit;
  }
  return out;
}

let built: { o: PadOverrides; dz: number; arcade: PadConfig; classic: PadConfig } | null = null;

/** The pad mapping for a game kind: the defaults, or those with the player's rebinding and deadzone (platform/input/pad-bindings). */
export function padConfigFor(arcade: boolean): PadConfig {
  const o = getPadOverrides();
  const dz = getPadDeadzone();
  if (Object.keys(o).length === 0 && dz === DEFAULT_PAD.deadzone) return arcade ? ARCADE_PAD : DEFAULT_PAD;
  if (built?.o !== o || built.dz !== dz) {
    const mk = (base: PadConfig, a: boolean): PadConfig => ({
      ...base,
      deadzone: dz,
      buttons: padButtonsFor(o, a),
      pauseButton: padButtonFor(o, 'pause'),
    });
    built = { o, dz, arcade: mk(ARCADE_PAD, true), classic: mk(DEFAULT_PAD, false) };
  }
  return arcade ? built.arcade : built.classic;
}

function down(pad: PadSnapshot, i: number): boolean {
  const b = pad.buttons[i];
  return b !== undefined && (b.pressed || (b.value ?? 0) > 0.5);
}

/** Left stick to direction bits. Axis tests only (no trigonometry), so a diagonal push sets two bits. */
export function stickCommand(x: number, y: number, deadzone: number): Command {
  let cmd = 0;
  if (x < -deadzone) cmd |= Cmd.left;
  else if (x > deadzone) cmd |= Cmd.right;
  if (y < -deadzone) cmd |= Cmd.up;
  else if (y > deadzone) cmd |= Cmd.down;
  return cmd;
}

/** Pad state to a Command bitset: left stick and d-pad move, A/B abilities, Y capture, bumpers and triggers swap. */
export function commandFromPad(pad: PadSnapshot | null, capturable: boolean, cfg: PadConfig = DEFAULT_PAD): Command {
  if (pad === null || pad.connected === false) return 0;
  let cmd = stickCommand(pad.axes[0] ?? 0, pad.axes[1] ?? 0, cfg.deadzone);
  for (const [i, bit] of Object.entries(cfg.buttons)) {
    if (bit === Cmd.capture && !capturable && cfg.arcade !== true) continue; // Arcade's Y is Trap, never gated
    if (down(pad, Number(i))) cmd |= bit;
  }
  return cmd;
}

/** True when the pause button went from up to down. Pass the previous held state; returns the new one too. */
export function pauseEdge(
  wasDown: boolean,
  pad: PadSnapshot | null,
  cfg: PadConfig = DEFAULT_PAD,
): { pressed: boolean; down: boolean } {
  const now = pad !== null && pad.connected !== false && down(pad, cfg.pauseButton);
  return { pressed: now && !wasDown, down: now };
}

/** First connected pad of `navigator.getGamepads()` (which may hold nulls), or null. */
export function firstPad(pads: ArrayLike<PadSnapshot | null> | null | undefined): PadSnapshot | null {
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected !== false) return p;
  }
  return null;
}

/** The `n`th (0-based) connected pad: Player 1 is the first, Player 2 the second (local two-player). */
export function nthPad(pads: ArrayLike<PadSnapshot | null> | null | undefined, n: number): PadSnapshot | null {
  let seen = 0;
  for (let i = 0; pads && i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected !== false && seen++ === n) return p;
  }
  return null;
}
