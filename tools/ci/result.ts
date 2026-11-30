/** Typed check result (rearch slice 5, shadow mode: no existing caller uses it yet). */
export type Verdict = 'ok' | 'red' | 'infra-lost' | 'not-run' | 'usage';
export type Coverage = 'full' | 'partial';

export interface Result {
  verdict: Verdict;
  coverage: Coverage;
  ranOn?: string;
}

export const result = (verdict: Verdict, coverage: Coverage = 'full', ranOn?: string): Result =>
  ranOn === undefined ? { verdict, coverage } : { verdict, coverage, ranOn };

/** Only a full ok counts as proof; a partial ok never does. */
export const isProof = (r: Pick<Result, 'verdict' | 'coverage'>): boolean => r.verdict === 'ok' && r.coverage === 'full';
