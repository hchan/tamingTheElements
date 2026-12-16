import { ASSIST_ENABLED, assistRowFor } from '@core/index';

/** Game ticks per second (the sim runs at 50 Hz). */
const TICKS_PER_SECOND = 50;
const VARIANT_NAMES = ['Alpha', 'Beta', 'Gamma'] as const;

export interface AssistSlotInput {
  /** Feature flag; defaults to ASSIST_ENABLED (false today). */
  readonly enabled?: boolean;
  readonly hero: string;
  /** 0 alpha, 1 beta, 2 gamma. */
  readonly variant: number;
  /** False when there is no partner to call. */
  readonly partner: boolean;
  /** Ticks left on the shared cooldown. */
  readonly cooldownTicks: number;
  /** True while the assisting hero is on screen. */
  readonly onScreen: boolean;
}

export interface AssistSlotView {
  readonly label: 'Assist';
  readonly variant: string;
  readonly state: 'ready' | 'cooling' | 'on';
  /** Whole seconds while cooling, "on" while on screen, else empty. */
  readonly text: string;
}

/** Pure action-bar model for the Assist slot; null means the slot is hidden. */
export function assistSlot(input: AssistSlotInput): AssistSlotView | null {
  if (!(input.enabled ?? ASSIST_ENABLED) || !input.partner) return null;
  if (assistRowFor(input.hero, input.variant) === undefined) return null;
  const variant = VARIANT_NAMES[input.variant] ?? 'Alpha';
  if (input.onScreen) return { label: 'Assist', variant, state: 'on', text: 'on' };
  if (input.cooldownTicks > 0) {
    return { label: 'Assist', variant, state: 'cooling', text: String(Math.ceil(input.cooldownTicks / TICKS_PER_SECOND)) };
  }
  return { label: 'Assist', variant, state: 'ready', text: '' };
}
