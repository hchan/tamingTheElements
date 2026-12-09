// Nightly line-up gate for slot-1 ranged heroes (ideas/done/lineup-gate-slot1-ranged-ai.md). Headless only.
//   tsx tools/ci/ranged-spacing-gates.ts [--seeds 4] [--seed 1] [--out out/ranged-spacing-gates.json] [--no-fail]
// Plays tools/sim/range-probe.ts (Arcade, AI level 3, all 1v1 pairings) and exits 1 when a hero whose slot-1 ability
// (abilities[0]) is ranged lands its ranged hits closer, at the median, than its band in tools/ci/ranged-spacing-gates.json
// (minMedianRangedHitPx per hero). Bands are calibrated to today's AI; raise them as the spacing work lands
// (ideas/in-progress/ranged-heroes-fight-at-melee-range.md). Read-only: it never touches src/core.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { CHARACTERS } from '../../src/core/data/characters';
import { ABILITY_DEFS } from '../../src/core/sim/systems/projectile';
import { PROBE_RACES, type RaceRange, pct, probe } from '../sim/range-probe';
import { parseIntFlag } from '../sim/cli-flags';

export interface RangedSpacingConfig {
  /** Ranged hits a hero needs before its median counts (fewer fails: the measurement is too thin). */
  readonly minRangedHits: number;
  /** Per slot-1 ranged hero: the lowest allowed median centre-to-centre distance (px) of its ranged hits. */
  readonly minMedianRangedHitPx: Readonly<Record<string, number>>;
}

const CONFIG_PATH = new URL('./ranged-spacing-gates.json', import.meta.url);
export const loadRangedSpacingConfig = (path: URL | string = CONFIG_PATH): RangedSpacingConfig => JSON.parse(readFileSync(path, 'utf8')) as RangedSpacingConfig;

/** Heroes of the probe roster whose first ability slot is a ranged kind (range, debuff, omni). */
export const slot1RangedHeroes = (): string[] =>
  PROBE_RACES.filter((r) => {
    const first = CHARACTERS.find((c) => c.id === r)?.abilities[0];
    const k = ABILITY_DEFS.find((d) => d.id === first)?.kind;
    return k === 'range' || k === 'debuff' || k === 'omni';
  });

export interface RangedMedian { readonly race: string; readonly hits: number; readonly medianPx: number }
export const rangedMedians = (res: ReadonlyMap<string, RaceRange>, heroes: readonly string[] = slot1RangedHeroes()): RangedMedian[] =>
  heroes.map((race) => {
    const d = res.get(race)?.rangedDists ?? [];
    return { race, hits: d.length, medianPx: pct(d, 0.5) };
  });

/** Human-readable failures of the medians against the bands (empty when all pass). */
export function judgeRangedSpacing(rows: readonly RangedMedian[], config: RangedSpacingConfig = loadRangedSpacingConfig()): string[] {
  const fails: string[] = [];
  for (const r of rows) {
    const band = config.minMedianRangedHitPx[r.race];
    if (band === undefined) fails.push(`${r.race}: no minMedianRangedHitPx band in ranged-spacing-gates.json`);
    else if (r.hits < config.minRangedHits) fails.push(`${r.race}: only ${String(r.hits)} ranged hits < ${String(config.minRangedHits)}`);
    else if (r.medianPx < band) fails.push(`${r.race}: median ranged hit distance ${String(r.medianPx)} px < band ${String(band)} px`);
  }
  return fails;
}

export function main(argv: readonly string[]): number {
  try {
    const { values } = parseArgs({ args: [...argv], options: { seeds: { type: 'string' }, seed: { type: 'string' }, out: { type: 'string' }, 'no-fail': { type: 'boolean' } } });
    const rows = rangedMedians(probe(parseIntFlag('seeds', values.seeds, 4, 1, 10000), parseIntFlag('seed', values.seed, 1, 0, 2147483647), 3));
    const fails = judgeRangedSpacing(rows);
    console.log(rows.map((r) => `${r.race.padEnd(15)} ${String(r.hits).padStart(5)} hits, median ${String(r.medianPx)} px`).join('\n'));
    console.log(fails.length === 0 ? `Ranged spacing gates: ok (${String(rows.length)} heroes)` : `Ranged spacing gates FAILED:\n${fails.map((f) => `  ${f}`).join('\n')}`);
    const out = values.out ?? 'out/ranged-spacing-gates.json';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ fails, rows }, null, 2));
    return fails.length === 0 || values['no-fail'] === true ? 0 : 1;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
