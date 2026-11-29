import { ALL_ABILITIES, type RenderView } from '@core/index';
import type { FrameData } from './training-panel-model';

/**
 * Frame data of the move the player just cast, for the Training panel's readout. View only: it reads the action bar and the
 * ability data tables, never the sim. Mapping (ticks, 50 Hz): startup = the ability's `delayAfterAttackTicks` (0 if none);
 * active = its `durationTicks` (1 for an instant projectile or melee); recovery = the rest of the slot's cooldown, so the
 * total is the cooldown (at least startup + active). An estimate for readability, not a per-frame sim trace.
 */
export function frameDataFor(sprite: string, cooldownTicks: number): FrameData | undefined {
  const def = ALL_ABILITIES.find((d) => d.sprite === sprite);
  if (!def) return undefined;
  const startup = def.delayAfterAttackTicks ?? 0;
  const active = Math.max(1, def.durationTicks ?? 1);
  return { startup, active, recovery: Math.max(0, cooldownTicks - startup - active), startupKnown: def.delayAfterAttackTicks !== undefined };
}

/** Watches team 0's action bar: a slot whose ready tick moved forward was just cast (the first sight only records it). */
export class LastCastTracker {
  private readonly seen = new Map<string, number>();

  /** The frame data of a cast seen this call, else undefined (keep showing the previous one). */
  poll(view: RenderView): FrameData | undefined {
    const bar = view.actionBar(0);
    if (!bar) return undefined;
    let out: FrameData | undefined;
    bar.abilities.forEach((slot, i) => {
      const key = `${String(i)}:${slot.sprite}`;
      const prev = this.seen.get(key);
      this.seen.set(key, slot.readyTick);
      if (prev === undefined || slot.readyTick <= prev) return;
      out = frameDataFor(slot.sprite, slot.cooldownTicks) ?? out;
    });
    return out;
  }
}
