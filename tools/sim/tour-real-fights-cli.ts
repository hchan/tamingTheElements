// Plays World Tour (and its Challenges fights) with computer players and prints one row per stage and player kind.
// Run: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-real-fights-cli.ts [seeds=4] [tour|runs|challenges|survival] [out.json]`,
// with optional `--players=idle,masher,easy,hard` and, tour only, `--stages=2,3` to run a part of it and `--curve=easy,...`
// (nine of `easy|normal|hard[+up|+foeup]`) to try another difficulty curve without editing the model, and `--retry=N` (0 to 3)
// to play each stage as it is after N continues spent on it. `runs` plays whole tours, continues included, and counts stages cleared.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname } from 'node:path';
import { parseIntArg } from './cli-int.mjs';
import type { PlayerKind } from './tour-real-fights';
import type { FightStats } from './tour-real-fights-stats';

// The app modules that build the fights import stylesheets, which Node cannot load: resolve them as empty modules.
register('data:text/javascript,export const load=(u,c,n)=>u.endsWith(".css")?{format:"module",source:"",shortCircuit:true}:n(u,c)');

const { beginTourSurvival, dailyFight, ladderFight, survivalRoundSeed } = await import('../../src/game/app/tour-challenges');
const { CLIMB_RUNGS } = await import('../../src/game/app/climb-model');
const { ARCADE_RACES } = await import('../../src/game/app/arcade-pick');
const { survivalPick } = await import('../../src/game/app/arcade-survival');
const { survivalAdvance } = await import('../../src/game/app/survival-run');
const { TOUR_CONTINUES, TOUR_STAGES } = await import('../../src/game/app/tour-model');
const { PLAYERS, TEAMS, playFight, playStage, playTour, runFor, stageLife } = await import('./tour-real-fights');
const { dailyDate, parseCurve, summarizeFights } = await import('./tour-real-fights-stats');

const usage = (why: string): never => {
  console.error(`usage: tour-real-fights-cli [seeds=4] [tour|runs|challenges|survival] [out.json] [--players=a,b] [--stages=2,3] [--curve=...] [--retry=1]; ${why}`);
  process.exit(2);
};
const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith('--'));
const [seedArg, what = 'tour', out, ...extra] = argv.filter((a) => !a.startsWith('--'));
const seeds = parseIntArg(seedArg, 'seeds', { min: 1, fallback: 4, fail: usage });
if (what !== 'tour' && what !== 'runs' && what !== 'challenges' && what !== 'survival') usage(`unknown mode "${what}"`);
if (extra.length > 0) usage(`unexpected extra argument "${String(extra[0])}"`);
let players: readonly PlayerKind[] = PLAYERS;
let stages: readonly number[] | undefined;
let curve: ReturnType<typeof parseCurve> | undefined;
let retry = 0;
for (const flag of flags) {
  const eq = flag.indexOf('=');
  const name = eq < 0 ? flag : flag.slice(0, eq);
  const value = eq < 0 ? '' : flag.slice(eq + 1);
  if (what !== 'tour' && (name === '--stages' || name === '--curve' || name === '--retry')) usage(`${name} is for tour only`);
  if (name === '--stages') stages = value.split(',').map((v) => parseIntArg(v, 'stage', { min: 1, max: TOUR_STAGES, fail: usage }));
  else if (name === '--curve') {
    try {
      curve = parseCurve(value);
    } catch (e) {
      usage((e as Error).message);
    }
  }
  else if (name === '--retry') retry = parseIntArg(value, 'retry', { min: 0, max: TOUR_CONTINUES, fail: usage });
  else if (name === '--players') {
    players = value.split(',').map((v) => PLAYERS.find((k) => k === v) ?? usage(`unknown player "${v}"`));
  } else usage(`unknown flag "${flag}"`);
}
const attacking = players.filter((p) => p !== 'idle');
if (what !== 'tour' && attacking.length === 0) usage(`${what} needs a player other than idle`);
// Made before the fights, so a new folder cannot lose their rows.
if (out !== undefined) mkdirSync(dirname(out), { recursive: true });
const rows: Record<string, unknown>[] = [];
/** Rows are saved after every fight, so a stopped run keeps what it finished. Renamed into place: a stop cannot cut the file. */
const save = (): void => {
  if (out === undefined) return;
  writeFileSync(`${out}.part`, JSON.stringify(rows));
  renameSync(`${out}.part`, out);
};
const keep = (key: Record<string, unknown>, r: FightStats): FightStats => {
  rows.push({ ...key, ...r });
  save();
  return r;
};

function tour(seeds: number): void {
  for (const player of players) {
    const n = player === 'idle' ? 1 : seeds;
    for (const stage of stages?.map((s) => s - 1) ?? Array.from({ length: TOUR_STAGES }, (_, i) => i)) {
      const fights: FightStats[] = [];
      const life: number[] = [];
      for (let team = 0; team < TEAMS.length; team++) {
        for (let seed = 1; seed <= n; seed++) {
          const run = runFor(team, seed);
          const max = stageLife(run, stage, retry);
          const r = keep({ mode: 'tour', player, stage: stage + 1, team, seed, retry, max }, playStage(run, stage, player, curve?.[stage], retry));
          fights.push(r);
          life.push(max[1]);
        }
      }
      console.log(`${player.padEnd(6)} stage ${String(stage + 1)} foeLife=${String(Math.round(life.reduce((a, b) => a + b, 0) / life.length))} | ${summarizeFights(fights)}`);
    }
  }
}

/** Whole tours: how many of them clear each stage with the continues a run has. */
function runs(seeds: number): void {
  for (const player of attacking) {
    const cleared: number[] = [];
    for (let team = 0; team < TEAMS.length; team++) {
      for (let seed = 1; seed <= seeds; seed++) {
        const stagesCleared = playTour(runFor(team, seed), player);
        cleared.push(stagesCleared);
        rows.push({ mode: 'runs', player, team, seed, cleared: stagesCleared });
        save();
      }
    }
    const share = Array.from({ length: TOUR_STAGES }, (_, i) => cleared.filter((c) => c > i).length);
    console.log(`runs ${player.padEnd(6)} n=${String(cleared.length)} cleared stage 1..9: ${share.join(' ')}`);
  }
}

function survival(player: PlayerKind, seeds: number): void {
  const wins: number[] = [];
  const fights: FightStats[] = [];
  for (const lead of ARCADE_RACES) {
    for (let seed = 1; seed <= seeds; seed++) {
      let ctx = beginTourSurvival(lead, seed);
      while (!ctx.run.over && ctx.run.round <= 40) {
        const r = keep({ mode: 'survival', player, lead, seed, round: ctx.run.round }, playFight(survivalPick(ctx), survivalRoundSeed(seed, ctx.run.round), player));
        fights.push(r);
        ctx = { ...ctx, run: survivalAdvance(ctx.run, r.outcome === 'win', r.lifePm) };
      }
      wins.push(ctx.run.wins);
    }
  }
  wins.sort((a, b) => a - b);
  console.log(`survival ${player} wins min/med/max=${String(wins[0])}/${String(wins[wins.length >> 1])}/${String(wins[wins.length - 1])} | ${summarizeFights(fights)}`);
}

function challenges(seeds: number): void {
  for (const player of attacking) {
    survival(player, 1);
    for (let rung = 1; rung <= CLIMB_RUNGS; rung++) {
      const fights = ARCADE_RACES.slice(0, seeds * 3).map((lead) => {
        const f = ladderFight(lead, '2026-S4', rung);
        return keep({ mode: 'ladder', player, lead, rung }, playFight(f.pick, f.seed, player));
      });
      console.log(`ladder ${player} rung ${String(rung)} | ${summarizeFights(fights)}`);
    }
    const daily = ARCADE_RACES.flatMap((lead) =>
      Array.from({ length: seeds }, (_, d) => {
        const date = dailyDate(d);
        const f = dailyFight(lead, date);
        return keep({ mode: 'daily', player, lead, date }, playFight(f.pick, f.seed, player));
      }),
    );
    console.log(`daily ${player} | ${summarizeFights(daily)}`);
  }
}

/** Survival alone, over more seeds than the one `challenges` plays. */
function survivalOnly(seeds: number): void {
  for (const player of attacking) survival(player, seeds);
}

({ tour, runs, challenges, survival: survivalOnly })[what as 'tour' | 'runs' | 'challenges' | 'survival'](seeds);
