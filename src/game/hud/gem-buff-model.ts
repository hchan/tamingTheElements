/**
 * Pure view-model of the gem power-up HUD icon (ideas/brainstorm/element-gems-g4.md). The sim gem block (G1) has no view field
 * yet, so this is written against a small reader interface like stun-bar-model.ts; no DOM, no Phaser, no painter.
 */
import { TICK_MS } from '@core/menu-index';
import { buffRemaining, GEM_BUFF_TICKS, GEM_POWERUPS } from '../app/gem-powerups';
import { GEM_ELEMENTS, type GemElement } from '../fx/gem-shapes';

/** Assumed shape of the view field G1 will provide for one fighter's active buff. */
export interface GemBuffReading {
  /** Power-up id from GEM_POWERUPS, e.g. 'fire-giant'. */
  readonly powerUpId: string;
  /** Tick at which the buff ends. */
  readonly untilTick: number;
  readonly nowTick: number;
  /** Player setting: no pulsing, steady glow. */
  readonly reducedMotion: boolean;
}

interface GemBuffView {
  /** Remaining fraction, 1 -> 0 while the icon drains. */
  readonly fill: number;
  /** Icon outline key (gem-shapes.ts); differs per element, not only colour. */
  readonly shape: GemElement;
  readonly name: string;
  /** Whole seconds left, rounded up. */
  readonly secondsLeft: number;
  /** Screen-reader line, e.g. "Giant, 7 s left". */
  readonly aria: string;
  /** True when the icon must hold a steady glow instead of pulsing. */
  readonly steady: boolean;
}

const TICKS_PER_SECOND = 1000 / TICK_MS;

/** The HUD view for an active buff, or null when the id is unknown or the buff has ended. */
export function gemBuffView(r: GemBuffReading): GemBuffView | null {
  const element = r.powerUpId.split('-')[0] as GemElement;
  if (!GEM_ELEMENTS.includes(element)) return null;
  const power = GEM_POWERUPS[element]?.find((p) => p.id === r.powerUpId);
  if (power === undefined) return null;
  if (r.untilTick - r.nowTick <= 0) return null;
  const fill = buffRemaining(r.untilTick, r.nowTick);
  const secondsLeft = Math.ceil((fill * GEM_BUFF_TICKS) / TICKS_PER_SECOND);
  return { fill, shape: element, name: power.name, secondsLeft, aria: `${power.name}, ${String(secondsLeft)} s left`, steady: r.reducedMotion };
}
