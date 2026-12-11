import { clamp01 } from '../views/pose-math';
import { Cmd } from '@core/index';
import { ACTION_COMMAND } from '../input/key-map';
import { actionKeyLabel, DEFAULT_BINDINGS, GAME_ACTIONS, type Bindings } from '../platform/input/bindings';
import { mute } from '../fx/grim-fx';
import type { SlotKind } from './action-bar-types';
import { LOGICAL_HEIGHT } from '../boot/viewport';

/** Phaser-free layout helpers of the action bar (split out of action-bar.ts, which re-exports them). */
export { LOGICAL_HEIGHT };
export const ACTION_BAR_HEIGHT = 80;
export const TOP_BORDER = 1;
export const SLOT_BORDER = 2;
/** Legacy `Global.actionBarHeight - slotBorderWidth / 2 - topBorderWidth * 2`. */
export const SLOT_SIDE = ACTION_BAR_HEIGHT - SLOT_BORDER / 2 - TOP_BORDER * 2;
export const BAR_Y = LOGICAL_HEIGHT - ACTION_BAR_HEIGHT;
export const COOLDOWN_COLOR = 0x090909;
export const CAPTURE_READY_COLOR = 0xb39653;

/** Upper bound on the phone-boost multiplier applied to slot label font sizes. */
export const SLOT_LABEL_BOOST_MAX = 1.8;

/** Icon padding inside a slot frame (Classic dressing). */
export const ICON_PAD = 8;
export const ICON_FRAME = 'icon';

/** Aspect-preserving fit of a `fw` x `fh` frame into a `size` square, centred: the same visual size for every icon. */
export function fitIcon(fw: number, fh: number, size: number): { w: number; h: number; dx: number; dy: number } {
  const k = Math.min(size / Math.max(1, fw), size / Math.max(1, fh));
  const w = fw * k;
  const h = fh * k;
  return { w, h, dx: (size - w) / 2, dy: (size - h) / 2 };
}

/** Key label per command bit, shown in the slot corner. */
export type KeyLabels = Readonly<Record<number, string>>;

/** Labels from the live key bindings: the first bound key of each slot's action (`Digit1` -> `1`, `KeyC` -> `C`). */
export function labelsFromBindings(bindings: Bindings, arcade = false): KeyLabels {
  const out: Record<number, string> = {};
  for (const action of GAME_ACTIONS) {
    const label = actionKeyLabel(bindings, action, arcade);
    // Trap shares Capture's command bit 6 and the elemental ability the fourth swap's bit 10, so theirs live apart.
    const at = action === 'trap' ? TRAP_LABEL : action === 'elemental' ? ELEMENTAL_LABEL : action === 'cleanse' ? CLEANSE_LABEL : ACTION_COMMAND[action];
    if (label !== undefined) out[at] = label;
  }
  return out;
}

/** Where the Trap key's label sits in a KeyLabels (its command bit is Capture's). */
export const TRAP_LABEL = 100;
/** Where the elemental ability key's label sits in a KeyLabels (its command bit is the fourth swap's). */
export const ELEMENTAL_LABEL = 101;
/** Where the common Cleanse key's label sits in a KeyLabels (its command bit is the third swap's). */
export const CLEANSE_LABEL = 102;

export const DEFAULT_KEY_LABELS: KeyLabels = labelsFromBindings(DEFAULT_BINDINGS);

export const SWAP_CMDS = [Cmd.swap1, Cmd.swap2, Cmd.swap3, Cmd.swap4] as const;
export const ABILITY_CMDS = [Cmd.primary, Cmd.secondary] as const;


/** Cell of each icon on the `hud:actions` sheet (`tools/assets/hud-gen/actions.py` TILES order, 4 per row, 64 px cells). */
export const ACTION_ICON = { trap: 0, tag: 1, charge: 2, weather: 3, dash: 4, guard: 5, super: 6, fire: 7, water: 8, earth: 9, air: 10, element: 11, cleanse: 12 } as const;
export const ACTION_SHEET = 'hud:actions';
export const SHEET_CELL = 64;
export const SHEET_COLS = 4;


/** The sheet cell an elemental box wears: its element's mark (1 fire, 2 water, 3 earth, 4 air), else the generic one. */
export function elementIcon(kind: number): number {
  return [ACTION_ICON.element, ACTION_ICON.fire, ACTION_ICON.water, ACTION_ICON.earth, ACTION_ICON.air][kind] ?? ACTION_ICON.element;
}



/** Line colour per element kind (index 0 is Void, a violet, so a Void box is not left bone; a second cue only: the icon's shape and the slot's words say which). */
export const ELEMENT_TINT: readonly number[] = [0xb48cff, 0xff7a3d, 0x5cc8ff, 0xc9a26b, 0xe6f4ff];

/** A ready tile's edge: the tile's element colour dulled to ash, or bone when it has none (readiness is also the lit text and the missing cooldown shade). */
export function readyEdge(element: number | undefined): number {
  return element !== undefined ? mute(ELEMENT_TINT[element] ?? 0xffffff, 0.5, 0.75) : 0xa89f88;
}

/** Horizontal scale (at most 1) that keeps a text `width` wide inside a slot `size` wide, leaving `pad` px each side. */
export function fitTextScale(width: number, size: number, pad = 4): number {
  return width <= 0 ? 1 : Math.min(1, Math.max(0.1, (size - pad * 2) / width));
}


/** Frame colour per kind of box in the dressed bar (the element's own colour for an Element box): ash-dulled, never the only cue. */
export const KIND_TINT: Readonly<Record<SlotKind, number>> = {
  ability: 0xffffff, capture: 0xc9a26b, swap: 0xffffff, trap: 0xc9a26b, elemental: 0xffffff, super: 0xffd15c,
  guard: 0xe6f4ff, dash: 0xe6f4ff, weather: 0x5cc8ff, charge: 0xff7a3d, cleanse: 0x9fdc8a, run: 0xe6f4ff,
};

/**
 * The dressed bar's parts of one box, in logical px, so nothing overlaps: a corner badge for the key (top-left), the icon centred in the
 * area above, and a label strip along the bottom. `keyLen` is the key label's length (a longer key widens the badge).
 */
export interface SlotParts {
  readonly badge: { x: number; y: number; w: number; h: number };
  readonly icon: { x: number; y: number; w: number; h: number };
  readonly strip: { x: number; y: number; w: number; h: number };
}
/** Label strip height as a share of the box: tall enough for 14 px label text at the legacy 77 px box (was 0.24, about 9 px on screen). */
const STRIP_RATIO = 0.3;
export function slotParts(x: number, y: number, size: number, keyLen: number): SlotParts {
  const stripH = Math.round(size * STRIP_RATIO);
  const pad = Math.max(2, Math.round(size * 0.04));
  const badgeH = Math.round(size * 0.2);
  const iconH = size - stripH - pad * 2 - 1;
  const iconW = Math.min(size - pad * 2, iconH);
  return {
    badge: { x: x + 2, y: y + 2, w: Math.max(badgeH, Math.round(badgeH * 0.55) * Math.max(1, keyLen) + 4), h: badgeH },
    icon: { x: x + (size - iconW) / 2, y: y + pad, w: iconW, h: iconH },
    strip: { x: x + 1, y: y + size - 1 - stripH, w: size - 2, h: stripH },
  };
}

/** Elapsed fraction of a cooldown that ends (becomes usable) at `readyTick`; 1 once ready. */
export function cooldownProgress(tick: number, readyTick: number, cooldownTicks: number): number {
  if (tick >= readyTick || cooldownTicks <= 0) return 1;
  return clamp01(1 - (readyTick - tick) / (cooldownTicks + 1));
}

