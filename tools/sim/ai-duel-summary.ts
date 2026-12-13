// Pure tally summary and result line for tools/sim/ai-duel.ts.
export interface DuelTally {
  aiLevel: number;
  teamSize: number;
  newWins: number;
  oldWins: number;
  draws: number;
  ticks: number;
  n: number;
}

export interface DuelSummary {
  aiLevel: number;
  teamSize: number;
  matches: number;
  newWins: number;
  oldWins: number;
  draws: number;
  newWinRate: number;
  avgSeconds: number;
}

export function duelSummary(t: DuelTally): DuelSummary {
  const newWinRate = Math.round((t.newWins * 1000) / (t.newWins + t.oldWins || 1)) / 10;
  return {
    aiLevel: t.aiLevel, teamSize: t.teamSize, matches: t.n, newWins: t.newWins, oldWins: t.oldWins, draws: t.draws,
    newWinRate, avgSeconds: Math.round(t.ticks / t.n / 50),
  };
}

export function duelLine(out: DuelSummary, json: boolean): string {
  return json
    ? JSON.stringify(out)
    : `new AI vs old AI (level ${out.aiLevel}): ${out.newWins}-${out.oldWins} (draws ${out.draws}) of ${out.matches}; new win rate of decided ${out.newWinRate}%; avg ${out.avgSeconds}s`;
}
