/** Typed check result (rearch slice 5; gate.ts appends evidence rows built from it, shadow mode). */
import { E2E_EXITS } from './e2e-result';

export type Verdict = 'ok' | 'red' | 'infra-lost' | 'not-run' | 'usage';
/** `important` / `rest` are the nightly e2e tiers (tools/ci/e2e-nightly-set.ts); only `full` and (for e2e-full push proof) `important` count. */
export type Coverage = 'full' | 'partial' | 'important' | 'rest';

export interface Result {
  verdict: Verdict;
  coverage: Coverage;
  ranOn?: string;
}

export const result = (verdict: Verdict, coverage: Coverage = 'full', ranOn?: string): Result =>
  ranOn === undefined ? { verdict, coverage } : { verdict, coverage, ranOn };

/** Only a full ok counts as proof; a partial ok never does. */
export const isProof = (r: Pick<Result, 'verdict' | 'coverage'>): boolean => r.verdict === 'ok' && r.coverage === 'full';

/** gate:commit / gate:push refused to start on a stale base (tools/ci/gate-stale-base.ts EXIT_GATE_STALE_BASE). */
const EXIT_STALE_BASE = 9;

/**
 * Maps a gate or e2e-router exit code to a Result (pure). Router codes (89/94/95/96 not-run, 3/92/93/124/255 infra-lost, ...)
 * come from E2E_EXITS; 9 (stale base) is not-run; any other nonzero code is red.
 */
export function resultFromExit(code: number, ranOn?: string): Result {
  if (code === 0) return result('ok', 'full', ranOn);
  if (code === EXIT_STALE_BASE) return result('not-run', 'partial', ranOn);
  const known = E2E_EXITS[code];
  if (known) return result(known.verdict, known.verdict === 'red' ? 'full' : 'partial', ranOn);
  return result('red', 'full', ranOn);
}
