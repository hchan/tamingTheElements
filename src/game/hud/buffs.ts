import { clamp01 } from '../views/pose-math';
import type { RenderView } from '@core/index';
import { StatusId } from '@core/index';
import { HUD_HEIGHT, mainBar } from './bars';

export const BUFF_SLOT = 20;
const BUFF_PADDING = 5;
export const FRIENDLY_COLOR = 0x7f9c5a;
export const HOSTILE_COLOR = 0xb5503c;
/** High-contrast, colour-blind-safe pair (blue vs vermillion). */
export const HC_FRIENDLY_COLOR = 0x56b4e9;
export const HC_HOSTILE_COLOR = 0xd55e00;

/** Friendly buffs draw a plus, hostile debuffs a cross, so the two differ by shape and not only by colour. */
type BuffGlyph = 'plus' | 'cross';

interface BuffSlot {
  readonly statusId: number;
  /** 0..1 of the status duration already elapsed (legacy `percentFinishedCD`). */
  readonly elapsed: number;
  readonly hostile: boolean;
  readonly x: number;
  readonly y: number;
  readonly color: number;
  readonly glyph: BuffGlyph;
}

export function buffColor(hostile: boolean, highContrast: boolean): number {
  if (highContrast) return hostile ? HC_HOSTILE_COLOR : HC_FRIENDLY_COLOR;
  return hostile ? HOSTILE_COLOR : FRIENDLY_COLOR;
}

/** Hostile statuses (red chips): the debuffs and damage over time; the self buffs are friendly (green). */
export const HOSTILE_STATUS: ReadonlySet<number> = new Set([
  StatusId.tornado, StatusId.iceBlast, StatusId.superSlow, StatusId.dazed, StatusId.iced, StatusId.downed, StatusId.silenced, StatusId.blinded, StatusId.frozen,
  StatusId.burning, StatusId.venom, StatusId.bleed, StatusId.static, StatusId.wound,
]);

export function isHostile(statusId: number): boolean {
  return HOSTILE_STATUS.has(statusId);
}

/** Remaining-time fraction state for one status; tick-based so pause freezes it. */
export function elapsedFraction(tick: number, startTick: number, expireTick: number): number {
  const duration = expireTick - startTick;
  if (duration <= 0) return 1;
  return clamp01((tick - startTick) / duration);
}

/**
 * Buff slots left to right below the health bar, one per active status. `textBottom` is where the hero's words end: they
 * wrap to several lines in the same column, so the row moves under them instead of covering the health word.
 */
export function collectBuffs(view: RenderView, id: number, xOffset: number, highContrast = false, textBottom = 0): BuffSlot[] {
  const out: BuffSlot[] = [];
  const minX = mainBar(xOffset).minX;
  const y = Math.max(HUD_HEIGHT - BUFF_PADDING - BUFF_SLOT, Math.ceil(textBottom) + BUFF_PADDING);
  const tick = view.tick;
  view.forEachStatus(id, (st) => {
    const hostile = isHostile(st.id);
    out.push({
      statusId: st.id,
      elapsed: elapsedFraction(tick, st.startTick, st.expireTick),
      hostile,
      x: minX + out.length * BUFF_SLOT,
      y,
      color: buffColor(hostile, highContrast),
      glyph: hostile ? 'cross' : 'plus',
    });
  });
  return out;
}
