/**
 * Read-time reclassification (owner 2026-12-22): a red e2e-full row is collected before a later known-red.json entry records its failures,
 * so the stored row stays `red` forever. Here the stored failures (nightly-status.json beside the ledger) are re-matched against the CURRENT
 * known-red.json each time the ledger is read. Nothing is written back.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readEvidence, type EvidenceRow } from './evidence';
import { markKnownRed } from './evidence-known-red';
import { loadKnownRed, type KnownRedEntry } from './known-red';
import { validateStatus } from './nightly-status';

/** Rows with the status's own sha re-marked against `known`; every other row is untouched. A status whose listed failures do not add up to counts.failed never upgrades a row. */
export function reclassifyRows(rows: readonly EvidenceRow[], known: readonly KnownRedEntry[], status: { sha: string; state: string; failed: readonly { file: string; title: string; times?: number }[]; counts?: { failed: number } } | undefined): EvidenceRow[] {
  if (!status || status.state !== 'red') return [...rows];
  const listed = status.failed.reduce((n, t) => n + (t.times ?? 1), 0);
  if (status.counts !== undefined && listed !== status.counts.failed) return [...rows];
  const marked = markKnownRed(rows, known, { [status.sha]: status.failed });
  return rows.map((r, i) => (r.sha === status.sha ? (marked[i] ?? r) : r));
}

/** readEvidence plus read-time reclassification; falls back to the plain rows when the status or known-red.json is unreadable. Keeps the `unreadable` marker. */
export function readEvidenceReclassified(evidencePath: string, repo: string): EvidenceRow[] {
  const rows = readEvidence(evidencePath);
  try {
    const st = validateStatus(JSON.parse(readFileSync(join(dirname(evidencePath), 'nightly-status.json'), 'utf8')) as unknown);
    const out = reclassifyRows(rows, loadKnownRed(repo), st);
    Object.defineProperty(out, 'unreadable', { value: (rows as { unreadable?: string[] }).unreadable ?? [], enumerable: false });
    return out;
  } catch {
    return rows;
  }
}
