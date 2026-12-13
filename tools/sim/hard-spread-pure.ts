// Pure maths for tools/sim/hard-spread.ts: per-hero win-rate spread over one or more tournament outputs
// (`pnpm sim:match --tournament --json`, one per seed set). No I/O, no clock, no randomness.

/** The part of a tournament JSON this tool reads: `ranking[].race` and `ranking[].winRate` (a 0..1 fraction). */
export interface TournamentLike {
  readonly ranking: readonly { readonly race: string; readonly winRate: number }[];
}

/** Validate parsed JSON as a tournament output; returns it unchanged or throws one labelled line. */
export function asTournament(label: string, json: unknown): TournamentLike {
  const bad = (): never => {
    throw new Error(`${label}: not a tournament JSON (want ranking[].race string, winRate 0..1)`);
  };
  const ranking = (json as { ranking?: unknown } | null)?.ranking;
  if (!Array.isArray(ranking)) return bad();
  for (const r of ranking as unknown[]) {
    const e = r as { race?: unknown; winRate?: unknown } | null;
    if (e === null || typeof e !== 'object' || typeof e.race !== 'string') return bad();
    if (
      typeof e.winRate !== 'number' ||
      !Number.isFinite(e.winRate) ||
      e.winRate < 0 ||
      e.winRate > 1
    )
      return bad();
  }
  return json as TournamentLike;
}

export interface SetStats {
  readonly label: string;
  /** Population sd over heroes, in percentage points. */
  readonly sd: number;
  readonly min: number;
  readonly minHero: string;
  readonly max: number;
  readonly maxHero: string;
}

export interface HeroRow {
  readonly hero: string;
  /** Win rate per set, percent, same order as the input sets. */
  readonly rates: readonly number[];
  readonly avg: number;
  readonly flag: 'over' | 'under' | '';
}

export interface SpreadReport {
  readonly labels: readonly string[];
  readonly sets: readonly SetStats[];
  /** Stats of the per-hero average over all sets. */
  readonly avg: SetStats;
  /** Rows sorted by avg desc, then hero name. */
  readonly rows: readonly HeroRow[];
  readonly over: readonly string[];
  readonly under: readonly string[];
}

export const OVER_LINE = 65;
export const UNDER_LINE = 35;

const r2 = (x: number): number => Math.round(x * 100) / 100;

/** Percent win rate per hero for one tournament, rounded to 0.1 like the hand-built tables. */
export function ratesOf(t: TournamentLike): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of t.ranking) m.set(r.race, Math.round(r.winRate * 1000) / 10);
  return m;
}

export function statsOf(label: string, rates: ReadonlyMap<string, number>): SetStats {
  const entries = [...rates.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (entries.length === 0) throw new Error(`no heroes in ${label}`);
  const n = entries.length;
  const mean = entries.reduce((s, [, v]) => s + v, 0) / n;
  const variance = entries.reduce((s, [, v]) => s + (v - mean) * (v - mean), 0) / n;
  let lo = entries[0]!;
  let hi = entries[0]!;
  for (const e of entries) {
    if (e[1] < lo[1]) lo = e;
    if (e[1] > hi[1]) hi = e;
  }
  return {
    label,
    sd: r2(Math.sqrt(variance)),
    min: lo[1],
    minHero: lo[0],
    max: hi[1],
    maxHero: hi[0],
  };
}

/** Build the report. Every set must list the same heroes. Over = above `overLine` on every set, under = below `underLine` on every set. */
export function buildReport(
  inputs: readonly { readonly label: string; readonly tournament: TournamentLike }[],
  overLine: number = OVER_LINE,
  underLine: number = UNDER_LINE,
): SpreadReport {
  if (inputs.length === 0) throw new Error('need at least one tournament');
  const perSet = inputs.map((i) => ratesOf(i.tournament));
  const first = perSet[0]!;
  for (const [k, m] of perSet.entries())
    if (m.size !== first.size || [...first.keys()].some((h) => !m.has(h)))
      throw new Error(`hero list of ${inputs[k]!.label} differs from ${inputs[0]!.label}`);
  const avgRates = new Map<string, number>();
  const rows: HeroRow[] = [...first.keys()].map((hero) => {
    const rates = perSet.map((m) => m.get(hero) ?? 0);
    const avg = Math.round((rates.reduce((s, v) => s + v, 0) / rates.length) * 10) / 10;
    avgRates.set(hero, avg);
    const flag = rates.every((v) => v > overLine)
      ? 'over'
      : rates.every((v) => v < underLine)
        ? 'under'
        : '';
    return { hero, rates, avg, flag };
  });
  rows.sort((a, b) => b.avg - a.avg || a.hero.localeCompare(b.hero));
  const labels = inputs.map((i) => i.label);
  return {
    labels,
    sets: perSet.map((m, k) => statsOf(labels[k]!, m)),
    avg: statsOf('avg', avgRates),
    rows,
    over: rows.filter((r) => r.flag === 'over').map((r) => r.hero),
    under: rows.filter((r) => r.flag === 'under').map((r) => r.hero),
  };
}

const statLine = (s: SetStats): string =>
  `${s.label}: sd ${s.sd.toFixed(2)} min ${s.min.toFixed(1)} (${s.minHero}) max ${s.max.toFixed(1)} (${s.maxHero})`;

/** Same layout as the tables in ideas/brainstorm/hard-ai-spread.md. */
export function formatReport(r: SpreadReport, title: string): string {
  const out = [`## ${title}`, ...r.sets.map(statLine), statLine(r.avg)];
  out.push(
    `| hero | ${[...r.labels, 'avg'].join(' | ')} |`,
    `|---|${'---|'.repeat(r.labels.length + 1)}`,
  );
  for (const row of r.rows)
    out.push(
      `| ${row.hero}${row.flag === '' ? '' : ` ${row.flag}`} | ${[...row.rates, row.avg].map((v) => v.toFixed(1)).join(' | ')} |`,
    );
  out.push(`over: ${r.over.join(', ') || '-'}`, `under: ${r.under.join(', ') || '-'}`);
  return out.join('\n');
}
