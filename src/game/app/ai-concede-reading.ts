import type { RenderView } from '@core/index';
import { EntityFlag, ROUNDS_TO_WIN, RoundPhase } from '@core/index';
import type { ConcedeReading } from './ai-concede';

/** Team life percent: all heroes of the team (benched included, dead as 0) over their summed max health. */
function teamLifePct(view: RenderView, team: number): number {
  let hp = 0;
  let max = 0;
  view.forEachCharacter((c) => {
    if (c.team !== team) return;
    max += c.maxHp;
    hp += (c.flags & EntityFlag.dead) !== 0 ? 0 : Math.max(0, c.hp);
  });
  return max > 0 ? (hp * 100) / max : 0;
}

/**
 * Builds one concede reading from the view, or null in Classic (no arcade block) or before round 1.
 * `lastRound` equals `round` only while fighting a deciding round (the foe on match point, so losing it loses the match, or
 * sudden death), else `round + 1`. Outside the fight a knocked-out team reads 0 % and the match ends by itself.
 */
export function concedeReading(view: RenderView, aiTeam: 0 | 1, ms: number): ConcedeReading | null {
  const a = view.arcade();
  if (!a || a.round < 1) return null;
  const foeTeam = aiTeam === 0 ? 1 : 0;
  const deciding = a.phase === RoundPhase.fight && (a.sudden || a.roundsWon[foeTeam] === ROUNDS_TO_WIN - 1);
  return {
    ms,
    round: a.round,
    lastRound: deciding ? a.round : a.round + 1,
    aiHpPct: teamLifePct(view, aiTeam),
    foeHpPct: teamLifePct(view, foeTeam),
  };
}
