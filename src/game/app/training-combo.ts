import type { RenderView } from '@core/index';
import { plural } from '../platform/text';

/** A combo as the Training readout shows it: hits landed and the scaled damage so far. */
export interface ComboReadout {
  readonly hits: number;
  readonly damage: number;
  /** True once the combo is over (finished or dropped): the line then says so. */
  readonly ended?: boolean;
}

/**
 * View-only combo trainer readout for team 0 (the player). The sim zeroes the live combo when it ends, so this keeps the
 * last finished combo on screen (marked `ended`) until the next one starts. Reads `RenderView.arcade()`; the sim is untouched.
 */
export class ComboTracker {
  private live: ComboReadout | undefined;

  /** Feed the current live combo each frame; returns the readout when it changed (live, or just ended), else undefined. */
  update(hits: number, damage: number): ComboReadout | undefined {
    if (hits > 0) {
      if (this.live?.hits === hits && this.live.damage === damage) return undefined;
      this.live = { hits, damage };
      return this.live;
    }
    const last = this.live;
    this.live = undefined;
    return last && { ...last, ended: true };
  }

  poll(view: RenderView): ComboReadout | undefined {
    const ar = view.arcade();
    return ar ? this.update(ar.comboHits[0], ar.comboDamage[0]) : undefined;
  }
}

/** Panel line; `undefined` before any combo. Damage rounds to a whole number. */
export function comboText(c: ComboReadout | undefined): string {
  if (!c) return 'Combo: none';
  return `${c.ended === true ? 'Combo over' : 'Combo'}: ${plural(c.hits, 'hit')}, ${String(Math.round(c.damage))} damage`;
}
