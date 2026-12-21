/**
 * Nightly e2e spec set (owner request: about 2 h, important tests only).
 * important = P0/P1 files (test-tiers.json; @smoke files count as P0) + open known-red files that are cheap
 * (recorded cost <= redMaxSec in e2e-durations.json) + `extra` - `exclude`; rest = every other spec file.
 * CLI: tsx tools/ci/e2e-nightly-set.ts important|rest [--json]  (prints tests/e2e/<file> paths).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadTiers, type TierData } from './test-tiers';
import { repoRoot } from '../repo-root';

export interface NightlySetConfig {
  budgetSec: number;
  redMaxSec: number;
  extra: string[];
  exclude: string[];
}
export interface DurationsData {
  specs: Record<string, { sec: number; tests?: number }>;
}
export interface RedRow {
  file: string;
  status?: string;
  kind?: string;
}

/** Seconds assumed for a spec missing from e2e-durations.json. */
export const DEFAULT_SPEC_SEC = 60;

const here = dirname(fileURLToPath(import.meta.url));
const root = repoRoot;

const base = (f: string): string => f.replace(/^.*\//, '');

export interface Inputs {
  specs: readonly string[]; // basenames of tests/e2e/*.spec.ts
  smokeFiles: readonly string[]; // basenames containing @smoke
  tiers: TierData;
  red: readonly RedRow[];
  durations: DurationsData;
  config: NightlySetConfig;
}

export function secOf(durations: DurationsData, file: string): number {
  return durations.specs[base(file)]?.sec ?? DEFAULT_SPEC_SEC;
}

/** Basenames in `files` with no entry in e2e-durations.json (they are costed at DEFAULT_SPEC_SEC). */
export function missingDurations(durations: DurationsData, files: readonly string[]): string[] {
  return files.filter((f) => durations.specs[base(f)] === undefined);
}

/** One warning line naming each spec costed at the default, or '' when none. */
export function missingDurationsWarning(durations: DurationsData, files: readonly string[]): string {
  const m = missingDurations(durations, files);
  if (m.length === 0) return '';
  return `warning: no e2e-durations.json entry for ${m.join(', ')}; assuming ${String(DEFAULT_SPEC_SEC)} s each (refresh with tools/ci/e2e-durations.ts)\n`;
}

/** Open e2e known-red rows whose spec exists and costs at most redMaxSec. */
export function cheapOpenRed(i: Inputs): string[] {
  const out: string[] = [];
  for (const r of i.red) {
    if (r.status !== 'open' || (r.kind ?? 'e2e') !== 'e2e') continue;
    const f = base(r.file);
    if (i.config.exclude.map(base).includes(f)) continue;
    if (i.specs.includes(f) && secOf(i.durations, f) <= i.config.redMaxSec) out.push(f);
  }
  return out;
}

/** Sorted basenames of the important set. */
export function importantFiles(i: Inputs): string[] {
  const out = new Set<string>();
  for (const f of i.specs) {
    const tier = i.tiers.files[f] ?? i.tiers.defaultTier;
    if (tier === 'P0' || tier === 'P1') out.add(f);
    if (i.smokeFiles.includes(f)) out.add(f);
    if (i.tiers.overrides.some((o) => o.file === f && (o.tier === 'P0' || o.tier === 'P1'))) out.add(f);
  }
  for (const f of cheapOpenRed(i)) out.add(f);
  for (const f of i.config.extra.map(base)) if (i.specs.includes(f)) out.add(f);
  for (const f of i.config.exclude.map(base)) out.delete(f);
  return [...out].sort();
}

export function restFiles(i: Inputs): string[] {
  const imp = new Set(importantFiles(i));
  return i.specs.filter((f) => !imp.has(f)).sort();
}

export function totalSec(durations: DurationsData, files: readonly string[]): number {
  return files.reduce((a, f) => a + secOf(durations, f), 0);
}

/** Pure: the source with `//` and block comments removed; string, template and regex-free literals are kept (so a URL in a string survives). */
export function stripComments(src: string): string {
  const re = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  return src.replace(re, (m, str: string | undefined) => str ?? ' ');
}

/** Pure: true when the spec source carries a real @smoke tag (title or tag option), not one only named in a comment. */
export function hasSmokeTag(src: string): boolean {
  return stripComments(src).includes('@smoke');
}

export function loadInputs(): Inputs {
  const dir = join(root, 'tests', 'e2e');
  const specs = readdirSync(dir)
    .filter((f) => f.endsWith('.spec.ts'))
    .sort();
  const smokeFiles = specs.filter((f) => hasSmokeTag(readFileSync(join(dir, f), 'utf8')));
  const json = <T>(n: string): T => JSON.parse(readFileSync(join(here, n), 'utf8')) as T;
  return {
    specs,
    smokeFiles,
    tiers: loadTiers(),
    red: json<{ entries: RedRow[] }>('known-red.json').entries,
    durations: json<DurationsData>('e2e-durations.json'),
    config: json<NightlySetConfig>('e2e-nightly-set.json'),
  };
}

export function main(argv: readonly string[]): number {
  const which = argv[0];
  if ((which !== 'important' && which !== 'rest') || argv.slice(1).some((a) => a !== '--json')) {
    process.stderr.write('usage: e2e-nightly-set.ts important|rest [--json]\n');
    return 2;
  }
  const i = loadInputs();
  const names = which === 'important' ? importantFiles(i) : restFiles(i);
  process.stderr.write(missingDurationsWarning(i.durations, names));
  const files = names.map((f) => `tests/e2e/${f}`);
  const out = argv.includes('--json') ? `${JSON.stringify({ set: which, sec: totalSec(i.durations, names), files })}\n` : `${files.join('\n')}\n`;
  process.stdout.write(out);
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
