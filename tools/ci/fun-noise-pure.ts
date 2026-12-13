// Pure row builder for tools/ci/fun-noise.ts: block values, mean/min/max and out-of-band count for one metric.
export interface NoiseRow {
  metric: string;
  band: [number, number];
  values: number[];
  min: number;
  mean: number;
  max: number;
  blocksOut: number;
}

export function noiseRow(gate: { metric: string; min: number; max: number }, per: readonly Record<string, number>[]): NoiseRow {
  const v = per.map((p) => p[gate.metric] ?? Number.NaN);
  const mean = v.reduce((a, x) => a + x, 0) / v.length;
  return {
    metric: gate.metric,
    band: [gate.min, gate.max],
    values: v,
    min: Math.min(...v),
    mean,
    max: Math.max(...v),
    blocksOut: v.filter((x) => !(x >= gate.min && x <= gate.max)).length,
  };
}

export interface FunNoiseArgs {
  blocks: number;
  blockSize: number;
  teamSize: 1 | 2 | 3;
  aiLevel: number;
}

/** `--ai-level` 1..5 (Easy, Casual, Normal, Hard, WTF), see arcadeLevel in tools/sim/run-match-agents.ts. */
export const AI_LEVEL_MIN = 1;
export const AI_LEVEL_MAX = 5;

function digits(flag: string, raw: string, hint: string): number {
  if (!/^[0-9]+$/.test(raw)) throw new Error(`usage: --${flag} must be ${hint}, got "${raw}"`);
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) throw new Error(`usage: --${flag} must be ${hint}, got "${raw}"`);
  return n;
}

/** Strict parse of the fun-noise flags; throws a usage error naming the offending flag. */
export function parseFunNoiseArgs(values: Record<string, string | boolean | undefined>): FunNoiseArgs {
  const get = (flag: string, def: number, hint: string, ok: (n: number) => boolean): number => {
    const raw = values[flag];
    if (raw === undefined) return def;
    const n = typeof raw === 'string' ? digits(flag, raw, hint) : Number.NaN;
    if (!ok(n)) throw new Error(`usage: --${flag} must be ${hint}, got "${String(raw)}"`);
    return n;
  };
  return {
    blocks: get('blocks', 4, 'a positive integer', (n) => n >= 1),
    blockSize: get('block-size', 8, 'a positive integer', (n) => n >= 1),
    teamSize: get('team-size', 1, '1, 2 or 3', (n) => n >= 1 && n <= 3) as 1 | 2 | 3,
    aiLevel: get('ai-level', 3, `an integer ${String(AI_LEVEL_MIN)}..${String(AI_LEVEL_MAX)}`, (n) => n >= AI_LEVEL_MIN && n <= AI_LEVEL_MAX),
  };
}

/** The per-metric console line of tools/ci/fun-noise.ts. */
export function noiseLine(ts: number, aiLevel: number, row: NoiseRow, blocks: number): string {
  return `${String(ts)}v${String(ts)} ai${String(aiLevel)} ${row.metric.padEnd(20)} min ${row.min.toFixed(3)} mean ${row.mean.toFixed(3)} max ${row.max.toFixed(3)} band [${String(row.band[0])}, ${String(row.band[1])}] blocksOut ${String(row.blocksOut)}/${String(blocks)}`;
}

/** Output path: `--out` when given, else out/fun-noise-<ts>v<ts>-ai<level>.json. */
export function funNoiseOutPath(ts: number, aiLevel: number, out?: string): string {
  return out ?? `out/fun-noise-${String(ts)}v${String(ts)}-ai${String(aiLevel)}.json`;
}
