// `pnpm flake:hunt [--budget-min N] [--repeat N] [--dry-run]`: picks a slice of e2e specs from the flake ledger (specs never run
// first, then lowest pass rate, then slowest p90) and runs it through the router (`pnpm e2e:flake`, PC only), then merges the
// summary into tools/ci/flake-ledger.json. If the router wrote no summary (failed run), the hunt records its own one-row-per-spec
// summary (runs = repeat, passes = repeat on exit 0 else 0) so the PC time is never lost. Refuses CI=1, TTE_E2E_LOCAL and a missing PC remote. --dry-run prints and runs nothing.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { LEDGER_PATH, mergeSummary, readLedger, rollUp, type Ledger, type SpecStat, type SummaryRow } from './flake-ledger';

export const DEFAULT_SPEC_MS = 60_000;
const ROUTER_SUMMARY = '.scratch/pc-flake-summary.json';

/** Orders specs: never run first (input order), then lowest pass rate, then slowest p90, then name. */
export function rank(allSpecs: readonly string[], stats: readonly SpecStat[]): string[] {
  const by = new Map(stats.map((s) => [s.spec, s]));
  const never = allSpecs.filter((s) => (by.get(s)?.runs ?? 0) === 0);
  const seen = stats
    .filter((s) => s.runs > 0 && allSpecs.includes(s.spec))
    .sort((a, b) => a.passes / a.runs - b.passes / b.runs || b.p90Ms - a.p90Ms || (a.spec < b.spec ? -1 : 1))
    .map((s) => s.spec);
  return [...never, ...seen];
}

/** Takes specs in rank order while the estimated time (p90 or DEFAULT_SPEC_MS, times repeat) fits the budget; always at least one. */
export function pickSlice(allSpecs: readonly string[], ledger: Ledger, budgetMin: number, repeat: number): string[] {
  const stats = rollUp(ledger);
  const cost = new Map(stats.map((s) => [s.spec, s.p90Ms > 0 ? s.p90Ms : DEFAULT_SPEC_MS]));
  const picked: string[] = [];
  let ms = 0;
  for (const spec of rank(allSpecs, stats)) {
    const c = (cost.get(spec) ?? DEFAULT_SPEC_MS) * repeat;
    if (picked.length > 0 && ms + c > budgetMin * 60_000) continue;
    picked.push(spec);
    ms += c;
  }
  return picked;
}

/** Why a real run is refused, or undefined. */
export function refusal(env: NodeJS.ProcessEnv, hasRemote: boolean): string | undefined {
  if (env['CI']) return 'CI is set: flake hunts are PC-only lane jobs';
  if (env['TTE_E2E_LOCAL'] || env['TTE_ALLOW_MAC_E2E']) return 'the Mac is not allowed for flake hunts';
  if (!hasRemote) return 'no PC remote (set TTE_REMOTE or git config tte.remote)';
  return undefined;
}

export function command(specs: readonly string[], repeat: number): string[] {
  return ['corepack', 'pnpm', 'e2e:flake', '--repeat', String(repeat), ...specs];
}

/** The hunt's own summary when the router wrote none: one row per spec (key is the spec path), p90Ms the mean per spec-run. */
export function fallbackRows(specs: readonly string[], repeat: number, status: number | null, elapsedMs: number): SummaryRow[] {
  const p90Ms = specs.length > 0 ? Math.round(elapsedMs / (specs.length * repeat)) : 0;
  return specs.map((key) => ({ key, runs: repeat, passes: status === 0 ? repeat : 0, p90Ms }));
}

/** The router summary's well-formed rows, or undefined when it is missing, torn, not an array, or holds no valid row. */
export function readSummary(path: string): SummaryRow[] | undefined {
  if (!existsSync(path)) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed)) return undefined;
  const rows = parsed.filter((r: unknown): r is SummaryRow => {
    if (typeof r !== 'object' || r === null) return false;
    const o = r as Record<string, unknown>;
    return typeof o['key'] === 'string' && [o['runs'], o['passes'], o['p90Ms']].every((n) => typeof n === 'number' && Number.isFinite(n));
  });
  return rows.length > 0 ? rows : undefined;
}

export interface RecordDeps {
  run: () => { status: number | null };
  summaryPath: string;
  ledgerPath: string;
  now: () => string;
  clock: () => number;
}

/** Runs the router command, then merges its summary (or the fallback one) into the ledger file, even if the run throws. Returns the exit status. */
export function runAndRecord(specs: readonly string[], repeat: number, d: RecordDeps): number {
  const t0 = d.clock();
  let status: number | null = null;
  let ledgerBad = false;
  try {
    status = d.run().status;
  } finally {
    const rows = readSummary(d.summaryPath) ?? fallbackRows(specs, repeat, status, d.clock() - t0);
    const prev = readLedger(d.ledgerPath);
    if (prev.ok) {
      const merged = mergeSummary(prev.ledger, rows, d.now());
      const sorted = Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : 1)));
      writeFileSync(d.ledgerPath, `${JSON.stringify(sorted, null, 2)}\n`);
      process.stdout.write(`flake hunt: ledger written to ${d.ledgerPath} (${String(Object.keys(sorted).length)} entries)\n`);
    } else {
      ledgerBad = true;
      process.stderr.write(`${prev.error}\nflake hunt: ledger left untouched, this run's summary rows were not recorded\n`);
    }
  }
  if (status === null) return 1;
  return status === 0 && ledgerBad ? 2 : status;
}

export interface HuntArgs {
  budget: number;
  repeat: number;
  dry: boolean;
}

/** Parses argv (after the script name); accepts `--flag value` and `--flag=value`, throws `Unknown argument: X` otherwise. */
export function parseArgs(argv: readonly string[]): HuntArgs {
  const out: HuntArgs = { budget: 60, repeat: 5, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    const eq = a.indexOf('=');
    const name = eq < 0 ? a : a.slice(0, eq);
    if (name === '--dry-run' && eq < 0) {
      out.dry = true;
    } else if (name === '--budget-min' || name === '--repeat') {
      let v: string | undefined = eq < 0 ? argv[++i] : a.slice(eq + 1);
      if (v?.startsWith('--')) v = undefined;
      const isBudget = name === '--budget-min';
      const ok = v !== undefined && (isBudget ? /^\d+(\.\d+)?$/ : /^\d+$/).test(v);
      const n = ok ? Number(v) : NaN;
      if (name === '--budget-min') out.budget = n;
      else out.repeat = n;
    } else throw new Error(`Unknown argument: ${a}`);
  }
  if (!(Number.isFinite(out.budget) && out.budget > 0) || !Number.isSafeInteger(out.repeat) || out.repeat < 1) throw new Error('--budget-min needs a positive number, --repeat a positive integer');
  return out;
}

function main(): void {
  let args: HuntArgs;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`flake hunt: ${(e as Error).message}\n`);
    process.exit(2);
  }
  const { budget, repeat, dry } = args;
  const all = readdirSync('tests/e2e')
    .filter((f) => f.endsWith('.spec.ts'))
    .sort()
    .map((f) => `tests/e2e/${f}`);
  const read = readLedger(LEDGER_PATH);
  if (!read.ok) {
    process.stderr.write(`${read.error}\n`);
    process.exit(2);
  }
  const specs = pickSlice(all, read.ledger, budget, repeat);
  const cmd = command(specs, repeat);
  process.stdout.write(
    `flake hunt: ${String(specs.length)}/${String(all.length)} specs, budget ${String(budget)} min, repeat ${String(repeat)}\n${specs.join('\n')}\n$ ${cmd.join(' ')}\n`,
  );
  if (dry) return;
  const remote = process.env['TTE_REMOTE'] || spawnSync('git', ['config', 'tte.remote'], { encoding: 'utf8' }).stdout.trim();
  const why = refusal(process.env, Boolean(remote));
  if (why) {
    process.stderr.write(`flake hunt refused: ${why}\n`);
    process.exit(2);
  }
  rmSync(ROUTER_SUMMARY, { force: true });
  const code = runAndRecord(specs, repeat, {
    run: () => spawnSync(cmd[0] as string, cmd.slice(1), { stdio: 'inherit' }),
    summaryPath: ROUTER_SUMMARY,
    ledgerPath: LEDGER_PATH,
    now: () => new Date().toISOString(),
    clock: () => Date.now(),
  });
  process.exit(code);
}

if (process.argv[1]?.endsWith('flake-hunt.ts')) main();
