import type { Bindings } from '../platform/input/bindings';

/**
 * Registry key for the live player who can call the assist in this fight: scenes/arena-input.ts sets it, the HUD chip
 * (assist-indicator.ts) reads it to name their key. Absent in a replay and in a fight without assists.
 */
export const ASSIST_OWNER_KEY = 'tte.assistOwner';

export interface AssistOwner {
  readonly team: number;
  /** The live bindings, so a rebind shows. */
  readonly bindings: () => Bindings;
}
