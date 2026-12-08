/**
 * Input-history display: collapses per-tick direction samples (dir8 index, -1 neutral)
 * into run-length entries and formats them as numpad notation or arrows, as in a
 * fighting-game training readout. Pure; a motion matcher (down, down-forward, forward)
 * can later read the same entries. Directions are mirrored when facing left so
 * "6" always means toward the opponent.
 */

/** dir8 index (0 = east, counter-clockwise, y down) to numpad digit, facing right. */
const NUMPAD: readonly number[] = [6, 9, 8, 7, 4, 1, 2, 3];
const ARROWS: Readonly<Record<number, string>> = {
  5: "•",
  6: "→",
  9: "↗",
  8: "↑",
  7: "↖",
  4: "←",
  1: "↙",
  2: "↓",
  3: "↘",
};

export interface HistoryEntry {
  /** Numpad digit 1-9 relative to facing; 5 is neutral. */
  readonly pad: number;
  /** Consecutive ticks held. */
  readonly ticks: number;
}

/** Numpad digit for a dir8 index (or -1 neutral); facing -1 mirrors left/right. */
export function padDigit(dir: number, facing: 1 | -1 = 1): number {
  if (dir < 0 || dir > 7) return 5;
  const d = facing === 1 ? dir : (12 - dir) % 8;
  return NUMPAD[d] as number;
}

/** Run-length collapse of per-tick dir8 samples into entries, oldest first. */
export function collapseHistory(dirs: readonly number[], facing: 1 | -1 = 1): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const dir of dirs) {
    const pad = padDigit(dir, facing);
    const last = out[out.length - 1];
    if (last && last.pad === pad) out[out.length - 1] = { pad, ticks: last.ticks + 1 };
    else out.push({ pad, ticks: 1 });
  }
  return out;
}

/** Text readout, newest last, for example "2 3 6" or arrows with `arrows: true`. */
export function formatHistory(
  entries: readonly HistoryEntry[],
  opts: { arrows?: boolean; skipNeutral?: boolean } = {},
): string {
  return entries
    .filter((e) => !(opts.skipNeutral && e.pad === 5))
    .map((e) => (opts.arrows ? (ARROWS[e.pad] as string) : String(e.pad)))
    .join(" ");
}
