// Headless AI-vs-AI match runner (`pnpm sim:match`). Node only: no Phaser, no DOM.
// Single pairing:  pnpm sim:match --a fiara --b curomo --agents scripted,random --seeds 20 --level 5 [--json]
// --no-traps (Arcade): masks the Trap command bit from every agent; trap hits show as trap-bomb / trap-spike in damageByAbility.
// --cc (Arcade): plays with the withCrowdControl flag on (dev tool; Tornado dazes).
// Round robin:     pnpm sim:match --tournament --seeds 4 [--agents scripted,scripted] [--json]
// Every seed is played with the sides swapped on odd seeds (team 0 carries the difficulty handicap), so side bias cancels.
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { SIM_FLAGS_ENV, simFlagOverrideLabel } from './sim-flag-override';
import { formatStyleSummary } from './style-summary';
import { type PairingSummary, type TournamentSummary, runPairing, runTournament } from './run-match-tournament';
import {
  DEFAULT_MAX_TICKS,
  DEFAULT_STALEMATE_TICKS,
  FULL_RACES,
  RACES,
  RELEASED_RACES,
  type AgentKind,
  type Ruleset,
} from './run-match-types';

// Everything importers used from this file before the split stays exported from here.
export * from './run-match-types';
export * from './run-match-agents';
export * from './run-match-sim';
export * from './run-match-tournament';

// ---------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------

function pct(x: number): string {
  return `${(x * 100).toFixed(1)}%`;
}

function formatPairing(p: PairingSummary): string {
  const lines = [
    `${p.a} (${p.agents[0]}) vs ${p.b} (${p.agents[1]}): ${String(p.matches)} matches`,
    `  ${p.a} wins ${String(p.winsA)}, ${p.b} wins ${String(p.winsB)}, draws ${String(p.draws)}`,
    `  ${p.a} win rate ${pct(p.winRateA)} (Wilson 95% CI ${pct(p.winRateCI95[0])} to ${pct(p.winRateCI95[1])})`,
    `  mean ticks ${p.meanTicks.toFixed(0)}; ko ${String(p.endReasons.ko)}, timeout ${String(p.endReasons.timeout)}, stalemate ${String(p.endReasons.stalemate)}`,
    '  damage share:',
    ...Object.entries(p.damageShare)
      .sort((x, y) => y[1] - x[1])
      .map(([k, v]) => `    ${k.padEnd(22)}${pct(v).padStart(7)}`),
  ];
  return lines.join('\n');
}

function formatTournament(t: TournamentSummary): string {
  const w = 8;
  const head = ['row vs col'.padEnd(12), ...t.matrix.elements.map((e) => e.padStart(w))].join('');
  const rows = t.matrix.elements.map((e, i) =>
    [e.padEnd(12), ...(t.matrix.cells[i] ?? []).map((c) => pct(c.winRate).padStart(w))].join(''),
  );
  const rank = t.ranking.map(
    (r, i) => `${String(i + 1).padStart(3)}. ${r.race.padEnd(12)}${r.element.padEnd(7)}${pct(r.winRate).padStart(7)}`,
  );
  return [
    `Tournament: ${String(t.races.length)} races, ${String(t.seedsPerPairing)} seeds per pairing, ${String(t.matches)} matches`,
    '',
    'Element matchup matrix (win rate of the row element):',
    head,
    ...rows,
    '',
    'Race ranking:',
    ...rank,
    ...(t.styleMatrix ? ['', formatStyleSummary(t.styleMatrix)] : []),
  ].join('\n');
}

function parseAgents(v: string | undefined): readonly [AgentKind, AgentKind] {
  const parts = (v ?? 'scripted,scripted').split(',');
  const ok = (x: string | undefined): x is AgentKind => x === 'scripted' || x === 'random' || x === 'idle';
  const [x, y = x] = parts;
  if (!ok(x) || !ok(y) || parts.length > 2) throw new Error(`--agents must be scripted|random|idle[,scripted|random|idle], got "${v ?? ''}"`);
  return [x, y];
}

function num(v: string | undefined, def: number, name: string, min = 0): number {
  if (v === undefined) return def;
  if (!/^\d+$/.test(v)) throw new Error(`--${name} must be a non-negative integer (digits only), got "${v}"`);
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n < min) throw new Error(`--${name} must be an integer >= ${min}, got "${v}"`);
  return n;
}

/** `--difficulty` value: a positive plain decimal (no empty, hex, exponent, sign or zero); undefined gives 1. */
function parseDifficulty(v: string | undefined): number {
  if (v === undefined) return 1;
  if (!/^\d+(\.\d+)?$/.test(v) || Number(v) <= 0) throw new Error(`--difficulty must be a positive number, got "${v}"`);
  return Number(v);
}

export function parseRuleOptions(
  ruleset: string | undefined,
  teamSize: string | undefined,
  aiLevel: string | undefined,
): { ruleset: Ruleset; teamSize: 1 | 2 | 3; aiLevel: number } {
  if (ruleset !== undefined && ruleset !== 'classic' && ruleset !== 'arcade') throw new Error(`--ruleset must be classic|arcade, got "${ruleset}"`);
  const size = num(teamSize, 1, 'team-size');
  if (size !== 1 && size !== 2 && size !== 3) throw new Error('--team-size must be 1, 2 or 3');
  const ai = num(aiLevel, 3, 'ai-level');
  if (!Number.isInteger(ai) || ai < 1 || ai > 5) throw new Error('--ai-level must be an integer 1..5');
  return { ruleset: ruleset ?? 'classic', teamSize: size, aiLevel: ai };
}

export function main(argv: readonly string[]): number {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: {
        a: { type: 'string' },
        b: { type: 'string' },
        agents: { type: 'string' },
        seeds: { type: 'string' },
        seed: { type: 'string' },
        level: { type: 'string' },
        difficulty: { type: 'string' },
        'max-ticks': { type: 'string' },
        'stalemate-ticks': { type: 'string' },
        ruleset: { type: 'string' },
        'team-size': { type: 'string' },
        'ai-level': { type: 'string' },
        'no-traps': { type: 'boolean' },
        cc: { type: 'boolean' },
        tournament: { type: 'boolean' },
        json: { type: 'boolean' },
        roster: { type: 'string' },
        style: { type: 'boolean' },
      },
    });
    if (values.tournament === true && (values.a !== undefined || values.b !== undefined)) throw new Error('--a/--b cannot be used with --tournament');
    if (values.tournament !== true && values.style === true) throw new Error('--style needs --tournament');
    if (values.cc === true && values.ruleset !== 'arcade') throw new Error('--cc needs --ruleset arcade');
    const base = {
      agents: parseAgents(values.agents),
      seeds: num(values.seeds, values.tournament === true ? 2 : 10, 'seeds', 1),
      seed: num(values.seed, 1, 'seed'),
      level: num(values.level, 1, 'level'),
      difficulty: parseDifficulty(values.difficulty),
      ...(values['max-ticks'] === undefined ? {} : { maxTicks: num(values['max-ticks'], DEFAULT_MAX_TICKS, 'max-ticks', 1) }),
      stalemateTicks: num(values['stalemate-ticks'], DEFAULT_STALEMATE_TICKS, 'stalemate-ticks', 1),
      ...parseRuleOptions(values.ruleset, values['team-size'], values['ai-level']),
      ...(values['no-traps'] === true ? { noTraps: true } : {}),
      ...(values.cc === true ? { cc: true } : {}),
    };
    if (values.roster !== undefined && values.roster !== 'legacy' && values.roster !== 'full' && values.roster !== 'released') throw new Error(`--roster must be legacy|released|full, got "${values.roster}"`);
    const roster = values.roster === 'full' ? FULL_RACES : values.roster === 'released' ? RELEASED_RACES : RACES;
    const forced = simFlagOverrideLabel();
    if (forced !== undefined) console.error(`note: forced sim flags (${SIM_FLAGS_ENV}=${forced})`);
    const withForced = <T extends object>(o: T): T | (T & { simFlags: string }) => (forced === undefined ? o : { ...o, simFlags: forced });
    if (values.tournament === true) {
      const t = runTournament(base, roster, values.style === true);
      console.log(values.json === true ? JSON.stringify(withForced(t), null, 2) : formatTournament(t));
      return 0;
    }
    for (const race of [values.a, values.b]) {
      if (race === undefined || !roster.includes(race)) throw new Error(`--a and --b must each be one of: ${roster.join(', ')}`);
    }
    const { summary } = runPairing({ ...base, races: roster, a: values.a ?? '', b: values.b ?? '' });
    console.log(values.json === true ? JSON.stringify(withForced(summary), null, 2) : formatPairing(summary));
    return 0;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.error('usage: pnpm sim:match --a <race> --b <race> [--agents scripted,random] [--seeds N] [--seed S] [--level L] [--difficulty D] [--ruleset classic|arcade] [--team-size 1|2|3] [--ai-level 1..5] [--no-traps] [--cc] [--roster legacy|released|full] [--json]');
    console.error('       pnpm sim:match --tournament [--seeds N] [--agents ...] [--roster legacy|released|full] [--style] [--json]');
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}

