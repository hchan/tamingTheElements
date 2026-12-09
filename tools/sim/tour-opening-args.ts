// Pure arg parser, kept free of src/game imports so tests/ (non-DOM tsconfig) can import it.
export interface TourOpeningArgs {
  n: number;
  secs: number;
}

/** Digits-only positive integers; throws a usage error naming the bad argument. */
export function parseTourOpeningArgs(argv: readonly string[]): TourOpeningArgs {
  if (argv.length > 4) {
    throw new Error(`usage: tour-opening-damage-cli [seeds=12] [seconds=6]; unexpected extra argument "${argv[4]}"`);
  }
  const one = (raw: string | undefined, name: string, def: number): number => {
    if (raw === undefined) return def;
    const v = /^\d+$/.test(raw) ? Number(raw) : 0;
    if (!Number.isSafeInteger(v) || v < 1) {
      throw new Error(`usage: tour-opening-damage-cli [seeds=12] [seconds=6]; ${name} must be a positive integer, got "${raw}"`);
    }
    return v;
  };
  return { n: one(argv[2], 'seeds', 12), secs: one(argv[3], 'seconds', 6) };
}
