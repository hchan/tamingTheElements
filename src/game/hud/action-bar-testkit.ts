import type { RenderActionBar } from '@core/index';
import type { buildSlots } from './action-bar';

export const bar = (over: Partial<RenderActionBar> = {}): RenderActionBar => ({
  tick: 100,
  abilities: [
    { sprite: 'a', readyTick: 0, cooldownTicks: 50 },
    { sprite: 'b', readyTick: 125, cooldownTicks: 49 },
  ],
  capture: { sprite: 'c', readyTick: 0, cooldownTicks: 10, capturable: false },
  swaps: [
    { sprite: 'x', dead: false },
    { sprite: 'y', dead: true },
  ],
  swapReadyTick: 100,
  swapCooldownTicks: 250,
  trap: undefined,
  elemental: undefined,
  ...over,
});

export const arc = (over: Partial<Parameters<typeof buildSlots>[2] & object> = {}): NonNullable<Parameters<typeof buildSlots>[2]> => ({
  meter: 1500, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: 0, cleanseIn: 0, keepCharge: false, ...over,
});
