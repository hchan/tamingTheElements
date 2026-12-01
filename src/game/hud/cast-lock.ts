import { stunWord } from './stun-secs';

/**
 * Cast-lock model for the ability tiles (ideas/brainstorm/wow-interrupts-and-silence.md): while a silence runs no ability can be cast, so every
 * ability tile shows one short word and a dim fraction. Pure render data (no sim input); the view still has to read the silence time (not yet on
 * `ArcadeView`, see the idea's Progress).
 */
interface CastLock {
  /** Tile word, e.g. `SILENCED 0.6s` (never colour alone). */
  readonly label: string;
  /** Screen-reader note for the announcer. */
  readonly note: string;
  /** Fraction of the silence still to run, 0..1, for a drain sweep on the tile. */
  readonly fraction: number;
}

/** The lock for a silence with `leftTicks` of `totalTicks` remaining; `undefined` when no silence runs. */
export function castLockOf(leftTicks: number, totalTicks: number): CastLock | undefined {
  if (!Number.isFinite(leftTicks) || !Number.isFinite(totalTicks)) return undefined;
  if (!(leftTicks > 0) || !(totalTicks > 0)) return undefined;
  return {
    label: stunWord('SILENCED', leftTicks),
    note: "Can't cast: silenced",
    fraction: Math.min(1, leftTicks / totalTicks),
  };
}
