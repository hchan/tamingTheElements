/** `tte:` window event names for the battle (constants only, imports nothing: platform is a leaf). Shared by the round view (dispatcher) and the first-run card (listener). */

/** Fired on `window` when a round ends (K.O. or time over): the card leaves at once instead of covering the result. */
export const ROUND_OVER_EVENT = 'tte:round-over';
/** Fired on `window` when a super cut-in starts: the card leaves at once (quickly, not on the slow fade) so it never sits on the cut-in band. */
export const SUPER_CUT_EVENT = 'tte:super-cut';
/** Fired on `window` each frame the super cut-in band is up (`detail`: its rows in HUD units) and when it goes (`detail` undefined): DOM overlays on those rows step aside. */
export const SUPER_BAND_EVENT = 'tte:super-band';
/** Fired on `window` when a tag call starts (from the tag view): the card leaves at once so it never sits on the action bar mid-swap. */
export const TAG_CALL_EVENT = 'tte:tag-call';
/** Fired on `window` once the FIGHT! banner has run out (tick based, from the round view): the card may then appear. */
export const FIGHT_OVER_EVENT = 'tte:fight-over';
/** Fired on `window` 125 fight ticks (2.5 s) after FIGHT_OVER_EVENT, from the round view: the card fades on fight time, not wall clock. */
export const FIGHT_SETTLED_EVENT = 'tte:fight-settled';
/** Fired on `window` when a player of a fight changes between gamepad and keys (`detail`: SeatDevice): the controls hint follows. */
export const SEAT_DEVICE_EVENT = 'tte:seat-device';
export interface SeatDevice {
  readonly side: number;
  readonly pad: boolean;
}
