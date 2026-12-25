import type Phaser from 'phaser';
import { LOGICAL_WIDTH } from '../boot/viewport';
import type { ActionSlot } from './action-bar';
import { HEADER_H } from './bar-groups';

/**
 * The boxes each action bar shows in each Arena as of its last redraw, for what is drawn beside them (the trap-timer marks):
 * the player's (Player 1's) and, in local two-player, Player 2's mirrored one.
 */
const bars = new WeakMap<Phaser.Scene, readonly ActionSlot[]>();
const secondBars = new WeakMap<Phaser.Scene, readonly ActionSlot[]>();

export function publishBar(arena: Phaser.Scene, slots: readonly ActionSlot[], second = false): void {
  (second ? secondBars : bars).set(arena, slots);
}

export function barSlotsOf(arena: Phaser.Scene, second = false): readonly ActionSlot[] {
  return (second ? secondBars : bars).get(arena) ?? [];
}

/** Clear of a ready Super box's glow (8 px past its edge). */
const BESIDE_GAP = 18;
const EDGE = 4;

/**
 * Where a strip `width` px wide fits without covering a box or a word: just past the last box of the bar's top row (the row with room
 * left when the bar wraps); over the group titles at the right end when that row is full. Undefined while there is no bar.
 */
export function spotBesideBar(slots: readonly ActionSlot[], width: number): { x: number; bottom: number } | undefined {
  if (slots.length === 0) return undefined;
  const top = Math.min(...slots.map((s) => s.y));
  const row = slots.filter((s) => s.y === top);
  const right = Math.max(...row.map((s) => s.x + s.size));
  if (right + BESIDE_GAP + width <= LOGICAL_WIDTH - EDGE) return { x: right + BESIDE_GAP, bottom: top + Math.min(...row.map((s) => s.size)) - EDGE };
  return { x: LOGICAL_WIDTH - EDGE - width, bottom: top - HEADER_H - EDGE };
}
