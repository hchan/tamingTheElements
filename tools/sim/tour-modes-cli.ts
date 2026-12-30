// Difficulty of the Challenges fights per date, rung or round (idea challenge-modes-difficulty-1227), with computer players and
// the builders the game itself uses (`dailyFight`, `ladderFight`, `beginTourSurvival`). Read-only tooling.
// Run: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-modes-cli.ts daily|ladder|survival` with optional
// `--players=masher,easy,hard`, daily `--from=2026-12-27 --dates=14`, ladder `--season=2026-S4 --rungs=1,7` and
// `--handicap=even|player-up|enemy-up` (a what-if in place of the rung's own), survival `--seeds=2`. Each row is wins/fights, one column per player.
import { register } from 'node:module';
import type { ArcadeHandicap } from '../../src/game/app/arcade-pick';
import { parseIntArg } from './cli-int.mjs';
import type { PlayerKind } from './tour-real-fights';

// The app modules that build the fights import stylesheets, which Node cannot load: resolve them as empty modules.
register('data:text/javascript,export const load=(u,c,n)=>u.endsWith(".css")?{format:"module",source:"",shortCircuit:true}:n(u,c)');

const { beginTourSurvival, dailyFight, ladderFight, survivalRoundSeed } = await import('../../src/game/app/tour-challenges');
const { ARCADE_RACES } = await import('../../src/game/app/arcade-pick');
const { CLIMB_RUNGS } = await import('../../src/game/app/climb-model');
const { survivalPick } = await import('../../src/game/app/arcade-survival');
const { survivalAdvance } = await import('../../src/game/app/survival-run');
const { dailyTwist } = await import('../../src/game/app/daily-twist');
const { playFight } = await import('./tour-real-fights');

const usage = (why: string): never => {
  console.error(`usage: tour-modes-cli daily|ladder|survival [--players=a,b] [--from= --dates=] [--season= --rungs= --handicap=] [--seeds=]; ${why}`);
  process.exit(2);
};
const [mode, ...flags] = process.argv.slice(2);
const opts = new Map<string, string>();
for (const flag of flags) {
  const m = /^--(players|from|dates|season|rungs|handicap|seeds)=(.+)$/.exec(flag);
  if (!m) usage(`unknown argument "${flag}"`);
  else opts.set(m[1] as string, m[2] as string);
}
const only: Readonly<Record<string, string>> = { from: 'daily', dates: 'daily', season: 'ladder', rungs: 'ladder', handicap: 'ladder', seeds: 'survival' };
if (mode === 'daily' || mode === 'ladder' || mode === 'survival') {
  for (const name of opts.keys()) {
    const owner = only[name];
    if (owner !== undefined && owner !== mode) usage(`--${name} is for ${owner} only`);
  }
}
const known: readonly PlayerKind[] = ['masher', 'easy', 'hard'];
const players = (opts.get('players')?.split(',') ?? known).map((v) => known.find((k) => k === v) ?? usage(`unknown player "${v}"`));
const int = (name: string, fallback: number): number => parseIntArg(opts.get(name), name, { min: 1, fallback, fail: usage });
const cell = (wins: number, n: number): string => `${String(wins)}/${String(n)}`;
const row = (label: string, cells: readonly string[]): void => {
  console.log([label, ...cells.map((c, i) => `${String(players[i])}=${c}`)].join(' '));
};

function daily(): void {
  const text = opts.get('from') ?? '2026-12-27';
  const from = Date.parse(text);
  // Date.parse rolls 02-30 over into March, so the date must read back as written.
  if (Number.isNaN(from) || new Date(from).toISOString().slice(0, 10) !== text) usage('bad --from date');
  for (let d = 0; d < int('dates', 14); d++) {
    const date = new Date(from + d * 86_400_000).toISOString().slice(0, 10);
    row(`${date} ${dailyTwist(date).id}`, players.map((player) => {
      const won = ARCADE_RACES.filter((lead) => {
        const f = dailyFight(lead, date);
        return playFight(f.pick, f.seed, player).outcome === 'win';
      }).length;
      return cell(won, ARCADE_RACES.length);
    }));
  }
}

function ladder(): void {
  const season = opts.get('season') ?? '2026-S4';
  if (!/^\d{4}-S[1-4]$/.test(season)) usage(`bad --season "${season}"`);
  const handicap = opts.get('handicap') as ArcadeHandicap | undefined;
  if (handicap !== undefined && handicap !== 'even' && handicap !== 'player-up' && handicap !== 'enemy-up') usage(`unknown handicap "${String(handicap)}"`);
  const rungs = opts.get('rungs')?.split(',').map((v) => parseIntArg(v, 'rung', { min: 1, max: CLIMB_RUNGS, fail: usage }))
    ?? Array.from({ length: CLIMB_RUNGS }, (_, i) => i + 1);
  for (const rung of rungs) {
    row(`rung ${String(rung)}`, players.map((player) => {
      const won = ARCADE_RACES.filter((lead) => {
        const f = ladderFight(lead, season, rung);
        return playFight(handicap ? { ...f.pick, handicap } : f.pick, f.seed, player).outcome === 'win';
      }).length;
      return cell(won, ARCADE_RACES.length);
    }));
  }
}

/** One run per lead and seed, stopped at 40 rounds; a row is the wins of the runs that reached that round. */
function survival(): void {
  const tally: { won: number[]; reached: number[] }[] = [];
  players.forEach((player, column) => {
    const runs: number[] = [];
    for (let seed = 1; seed <= int('seeds', 2); seed++) {
      for (const lead of ARCADE_RACES) {
        let ctx = beginTourSurvival(lead, seed);
        while (!ctx.run.over && ctx.run.round <= 40) {
          const r = playFight(survivalPick(ctx), survivalRoundSeed(seed, ctx.run.round), player);
          const at = (tally[ctx.run.round - 1] ??= { won: players.map(() => 0), reached: players.map(() => 0) });
          at.reached[column] = (at.reached[column] ?? 0) + 1;
          if (r.outcome === 'win') at.won[column] = (at.won[column] ?? 0) + 1;
          ctx = { ...ctx, run: survivalAdvance(ctx.run, r.outcome === 'win', r.lifePm) };
        }
        runs.push(ctx.run.wins);
      }
    }
    runs.sort((a, b) => a - b);
    const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
    console.log(`${player} runs=${String(runs.length)} wins mean=${mean.toFixed(1)} med=${String(runs[runs.length >> 1])} max=${String(runs[runs.length - 1])} none=${String(runs.filter((w) => w === 0).length)}`);
  });
  tally.forEach((t, i) => {
    row(`round ${String(i + 1)}`, players.map((_, column) => cell(t.won[column] ?? 0, t.reached[column] ?? 0)));
  });
}

if (mode === 'daily') daily();
else if (mode === 'ladder') ladder();
else if (mode === 'survival') survival();
else usage(`unknown mode "${String(mode)}"`);
