// New Arcade AI against the frozen previous one (tools/sim/arcade-ai-v1), same AI level on both sides, sides swapped on odd seeds.
// Usage: pnpm ai:duel [--ai-level 1..5] [--seeds N] [--team-size 1|2] [--json]
import { pathToFileURL } from 'node:url';
import { DuelArgsError, USAGE, parseDuelArgs, type DuelArgs } from './ai-duel-args';
import { duelLine, duelSummary, type DuelTally } from './ai-duel-summary';
import { RACES, runMatch } from './run-match';

/** Plays every raceA x raceB x seed pairing and returns the tally that duelSummary consumes. */
export function runDuel(
  { aiLevel, seeds, teamSize }: Pick<DuelArgs, 'aiLevel' | 'seeds' | 'teamSize'>,
  run: typeof runMatch = runMatch,
  races: readonly string[] = RACES,
): DuelTally {
  let newWins = 0;
  let oldWins = 0;
  let draws = 0;
  let ticks = 0;
  let n = 0;
  for (const raceA of races) {
    for (const raceB of races) {
      for (let s = 0; s < seeds; s++) {
        // A (new) plays raceA, B (old) plays raceB; sides swap on odd seeds so side bias cancels.
        const r = run({
          raceA, raceB, agentA: 'scripted', agentB: 'scripted', seed: 1000 + s, level: 1, difficulty: 1,
          aIsTeam0: s % 2 === 0, ruleset: 'arcade', aiLevel, teamSize, frozenV1: 'b',
        });
        n++;
        ticks += r.ticks;
        if (r.winner === 'a') newWins++;
        else if (r.winner === 'b') oldWins++;
        else draws++;
      }
    }
  }
  return { aiLevel, teamSize, newWins, oldWins, draws, ticks, n };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let parsed: ReturnType<typeof parseDuelArgs>;
  try {
    parsed = parseDuelArgs(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof DuelArgsError)) throw e;
    console.error(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  console.log(duelLine(duelSummary(runDuel(parsed)), parsed.json));
}
