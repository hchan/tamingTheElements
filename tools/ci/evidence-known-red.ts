/** Pure knownRed marking for evidence rows (rearch slice 5b; no I/O, no callers yet). */
import type { EvidenceRow } from './evidence';
import type { KnownRedEntry } from './known-red';

export interface FailingTest {
  file: string;
  title: string;
}

const base = (f: string): string => f.replace(/\\/g, '/').split('/').pop() ?? f;

/** Is this failing e2e test recorded? Same spec basename, title contains `titleIncludes`; unit entries never match. */
export const isRecordedE2eRed = (entries: readonly KnownRedEntry[], t: FailingTest): boolean =>
  entries.some((e) => (e.kind ?? 'e2e') === 'e2e' && base(e.file) === base(t.file) && t.title.includes(e.titleIncludes));

/**
 * Sets `knownRed: true` on a red e2e-full row whose failures (looked up by row sha in `failingBySha`) are non-empty and all recorded in
 * `knownRed`. Every other row is returned unchanged, and a stale `knownRed` on a row that no longer qualifies is dropped. Input is not mutated.
 */
export function markKnownRed(
  rows: readonly EvidenceRow[],
  knownRed: readonly KnownRedEntry[],
  failingBySha: Readonly<Record<string, readonly FailingTest[]>>,
): EvidenceRow[] {
  return rows.map((r) => {
    if (r.check !== 'e2e-full') return r;
    const failing = failingBySha[r.sha] ?? [];
    const qualifies = r.verdict === 'red' && failing.length > 0 && failing.every((t) => isRecordedE2eRed(knownRed, t));
    if (qualifies) return { ...r, knownRed: true };
    if (r.knownRed === undefined) return r;
    const { knownRed: _drop, ...rest } = r;
    return rest;
  });
}
