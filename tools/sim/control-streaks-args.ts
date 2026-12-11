// Argument parsing for tools/sim/control-streaks.mts (pure, unit-tested).
export const CONTROL_STREAKS_USAGE = 'usage: tsx tools/sim/control-streaks.mts <seeds=4> <minWallTicks=180> <topN=6> [--level=3 | --level 3] [--naive] [--wallpx=40 | --wallpx 40]';

export interface ControlStreaksArgs { seeds: number; minT: number; topN: number; level: number; wallPx: number; naive: boolean }

const POS_INT = /^\d+$/;
const VALUE_FLAGS = ['level', 'wallpx'];

/** Throws an Error (message ends with the usage) on an unknown flag, a missing value or a non-positive-integer number. */
export function parseControlStreaksArgs(argv: readonly string[]): ControlStreaksArgs {
  const vals: Record<string, string | undefined> = {};
  const pos: string[] = [];
  let naive = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--naive') { naive = true; continue; }
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const eq = a.indexOf('=');
    const name = eq < 0 ? a.slice(2) : a.slice(2, eq);
    if (!VALUE_FLAGS.includes(name)) throw new Error(`unknown flag ${a}\n${CONTROL_STREAKS_USAGE}`);
    vals[name] = eq < 0 ? argv[++i] : a.slice(eq + 1);
  }
  const int = (label: string, s: string | undefined, dflt: number, given = s !== undefined): number => {
    if (!given) return dflt;
    if (s === undefined || !POS_INT.test(s) || Number(s) < 1) throw new Error(`${label} needs a positive integer, got ${JSON.stringify(s)}\n${CONTROL_STREAKS_USAGE}`);
    return Number(s);
  };
  if (pos.length > 3) throw new Error(`unexpected argument "${pos[3]}"\n${CONTROL_STREAKS_USAGE}`);
  return {
    seeds: int('seeds', pos[0], 4), minT: int('minWallTicks', pos[1], 180), topN: int('topN', pos[2], 6),
    level: int('--level', vals['level'], 3, 'level' in vals), wallPx: int('--wallpx', vals['wallpx'], 40, 'wallpx' in vals), naive,
  };
}
