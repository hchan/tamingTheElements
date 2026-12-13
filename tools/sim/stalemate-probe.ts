// Why do Arcade AI matches stall? Replays (pair, seed) cases with the scripted AI and classifies each stalemate by where the
// fighters stand when it ends: clinch (both inside melee range), standoff (far apart: a ranged hero out of reach, or a keep-out
// band both respect), or mid. Also reports the HP-quiet window at the end of the match.
// Usage: pnpm ai:stalemates [--find tournament.json [--team-size 2]] [--cases tests/fixtures/ai/stalemate-seeds.json] [--ai-level 1..5] [--json]
//   a case is { a, b, seed, aIsTeam0?, teamSize?, note? }; seed is the exact match seed (as printed by the nightly fun-gates).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { runMatch, runPairing } from './run-match';

interface Case {
  readonly a: string;
  readonly b: string;
  readonly seed: number;
  readonly aIsTeam0?: boolean;
  readonly teamSize?: 1 | 2;
  readonly note?: string;
}

/** A flag value: digits only (no sign, spaces, exponent or hex), an integer in min..max; anything else throws a usage error naming the flag. */
export function parseIntFlag(flag: string, raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`--${flag} must be an integer ${String(min)}..${String(max)}, got '${raw}'`);
  return n;
}

/** The numeric flags: `--ai-level` 1..5 (as arcadeLevel in run-match-agents accepts) and `--team-size` 1 or 2. */
export function parseProbeArgs(v: { 'ai-level'?: string; 'team-size'?: string }): { aiLevel: number; teamSize: 1 | 2 } {
  return { aiLevel: parseIntFlag('ai-level', v['ai-level'], 1, 5, 3), teamSize: parseIntFlag('team-size', v['team-size'], 1, 2, 1) as 1 | 2 };
}


/** Reads and parses a JSON file named by a flag; any failure throws one clean line naming the flag and path. */
export function readJsonFile(path: string, flag: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new Error(`--${flag}: cannot read JSON from ${path}: ${(e as Error).message}`, { cause: e });
  }
}

/** --find <tournament.json>: re-run the pairings that stalemated there (same base seed 1) and print their cases as JSON. */
function findCases(path: string, aiLevel: number, teamSizeFlag: 1 | 2): Case[] {
  const t = readJsonFile(path, 'find') as { seedsPerPairing: number; pairs: { a: string; b: string; endReasons: { stalemate: number } }[] };
  const teamSize = teamSizeFlag;
  const out: Case[] = [];
  for (const p of t.pairs) {
    if (p.endReasons.stalemate === 0) continue;
    const { results } = runPairing({ a: p.a, b: p.b, agents: ['scripted', 'scripted'], seeds: t.seedsPerPairing, seed: 1, level: 1, difficulty: 1, ruleset: 'arcade', aiLevel, teamSize });
    for (const r of results) if (r.endReason === 'stalemate') out.push({ a: p.a, b: p.b, seed: r.seed, aIsTeam0: r.aIsTeam0, teamSize });
  }
  return out;
}

const CLINCH_PX = 160;
const STANDOFF_PX = 420;

interface Row {
  readonly a: string;
  readonly b: string;
  readonly seed: number;
  readonly endReason: string;
  readonly ticks: number;
  readonly gapPx: number;
  readonly kind: 'clinch' | 'mid' | 'standoff' | 'n/a';
  readonly quietTicks: number;
}

const USAGE = 'Usage: pnpm ai:stalemates [--find tournament.json [--team-size 1|2]] [--cases file.json] [--ai-level 1..5] [--json]';

function main(): void {
  let values: ReturnType<typeof parseArgs<{ options: { cases: { type: 'string' }; 'ai-level': { type: 'string' }; json: { type: 'boolean' }; find: { type: 'string' }; 'team-size': { type: 'string' }; help: { type: 'boolean' } } }>>['values'];
  try {
    values = parseArgs({
      options: { cases: { type: 'string' }, 'ai-level': { type: 'string' }, json: { type: 'boolean' }, find: { type: 'string' }, 'team-size': { type: 'string' }, help: { type: 'boolean' } },
    }).values;
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    process.exit(2);
  }
  if (values.help === true) {
    console.log(USAGE);
    process.exit(0);
  }
  let parsed: ReturnType<typeof parseProbeArgs>;
  try {
    parsed = parseProbeArgs(values);
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    process.exit(2);
  }
  const { aiLevel, teamSize: teamSizeFlag } = parsed;
  const file = values.cases ?? 'tests/fixtures/ai/stalemate-seeds.json';
  let cases: Case[];
  try {
    if (values.find !== undefined) {
      console.log(JSON.stringify({ cases: findCases(values.find, aiLevel, teamSizeFlag) }, null, 1));
      process.exit(0);
    }
    cases = (readJsonFile(file, 'cases') as { cases: Case[] }).cases;
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    process.exit(2);
  }
  const rows: Row[] = [];
  for (const c of cases) {
    let gap = 0;
    let lastHp = -1;
    let quiet = 0;
    const r = runMatch({
      raceA: c.a, raceB: c.b, agentA: 'scripted', agentB: 'scripted', seed: c.seed, level: 1, difficulty: 1,
      aIsTeam0: c.aIsTeam0 ?? true, ruleset: 'arcade', aiLevel, teamSize: c.teamSize ?? 1,
      onTick: (world) => {
        const s = world.state;
        const pos: { team: number; cx: number; cy: number }[] = [];
        let hp = 0;
        for (let id = 0; id < MAX_ENTITIES; id++) {
          if (s.kind[id] !== EntityKind.character || (s.hp[id] ?? 0) <= 0) continue;
          hp += s.hp[id] ?? 0;
          pos.push({ team: s.team[id] ?? 0, cx: (s.x[id] ?? 0) + (s.w[id] ?? 0) / 2, cy: (s.y[id] ?? 0) + (s.h[id] ?? 0) / 2 });
        }
        quiet = hp === lastHp ? quiet + 1 : 0;
        lastHp = hp;
        let best = Infinity;
        for (const p of pos) for (const q of pos) if (p.team !== q.team) best = Math.min(best, Math.hypot(p.cx - q.cx, p.cy - q.cy));
        gap = best === Infinity ? 0 : Math.round(best);
      },
    });
    const stale = r.endReason === 'stalemate';
    rows.push({
      a: c.a, b: c.b, seed: c.seed, endReason: r.endReason, ticks: r.ticks, gapPx: gap,
      kind: !stale ? 'n/a' : gap <= CLINCH_PX ? 'clinch' : gap >= STANDOFF_PX ? 'standoff' : 'mid', quietTicks: quiet,
    });
  }
  if (values.json === true) console.log(JSON.stringify(rows));
  else {
    for (const r of rows) console.log(`${r.a} vs ${r.b} seed ${String(r.seed)}: ${r.endReason} at ${String(r.ticks)} ticks, gap ${String(r.gapPx)} px (${r.kind}), quiet ${String(r.quietTicks)}`);
    const stalled = rows.filter((r) => r.endReason === 'stalemate');
    const n = (k: Row['kind']): string => String(stalled.filter((r) => r.kind === k).length);
    console.log(`${String(stalled.length)} of ${String(rows.length)} cases stalemate: clinch ${n('clinch')}, mid ${n('mid')}, standoff ${n('standoff')}`);
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
