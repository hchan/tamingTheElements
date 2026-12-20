/** The commit a router job actually ran vs the one requested (idea e2e-router-print-run-sha): a PC run of an older sha once looked like proof of a fix. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The parsed value when it is a plain JSON object, else undefined. */
const asObject = (v: unknown): Record<string, unknown> | undefined => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);

/** The sha the job recorded (status.json, else meta.json, in the fetched job dir), or undefined when none was recorded. */
export function ranShaOf(dir: string): string | undefined {
  for (const f of ['status.json', 'meta.json']) {
    const p = join(dir, f);
    if (!existsSync(p)) continue;
    try {
      const s = asObject(JSON.parse(readFileSync(p, 'utf8')) as unknown)?.['sha'];
      if (typeof s === 'string' && /^[0-9a-f]{7,40}$/.test(s)) return s;
    } catch {
      /* unreadable file: try the next */
    }
  }
  return undefined;
}

/** Why the job could not record a sha (status.json `shaReason`, written by pc-job.ts), or a reason of our own when no status.json came back. */
export function shaReasonOf(dir: string): string {
  const p = join(dir, 'status.json');
  if (!existsSync(p)) return 'no status.json was fetched from the job';
  try {
    const o = asObject(JSON.parse(readFileSync(p, 'utf8')) as unknown);
    if (!o) return 'status.json is not a JSON object';
    const r = o['shaReason'];
    if (typeof r === 'string' && r !== '') return r;
    return 'status.json carries no sha (job script older than the sha record)';
  } catch {
    return 'status.json is unreadable';
  }
}

export const shaMismatch = (requested: string, ran: string | undefined): boolean => ran !== undefined && !(requested.startsWith(ran) || ran.startsWith(requested));

/** One line for stdout: both shas, and a `sha mismatch` marker the builder result can copy. */
export function shaLine(requested: string, ran: string | undefined, reason?: string): string {
  const r = requested.slice(0, 7);
  if (ran === undefined) return `e2e sha: requested ${r}, ran unknown (${reason ?? 'job recorded no sha'})\n`;
  return shaMismatch(requested, ran) ? `e2e sha: requested ${r}, ran ${ran.slice(0, 7)} -- sha mismatch: this run is NOT proof for ${r}\n` : `e2e sha: requested ${r}, ran ${ran.slice(0, 7)}\n`;
}

/** Local ISO time to the minute with the UTC offset, e.g. `2026-12-01T19:30-07:00` (dates the `e2e ran on:` line; Mac fallbacks were undatable). */
export function localStamp(d: Date): string {
  const p = (n: number): string => String(Math.abs(n)).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  return `${String(d.getFullYear())}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}${off < 0 ? '-' : '+'}${p(Math.trunc(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`;
}

/** The `sha X, <time>` tail of the `e2e ran on:` parentheses; `sha unknown` when the job recorded none. `snapshotOf` (the worktree HEAD, passed only when the run was a same-tree snapshot commit with another sha) adds `= snapshot of HEAD <7>`. */
export const ranOnTail = (sha: string | undefined, now: Date = new Date(), reason?: string, snapshotOf?: string): string =>
  `sha ${sha ? sha.slice(0, 7) : `unknown${reason ? ` (${reason})` : ''}`}${sha && snapshotOf ? ` = snapshot of HEAD ${snapshotOf.slice(0, 7)}` : ''}, ${localStamp(now)}`;

/** ` (snapshot base <parent7>)` when the tested snapshot's parent sha is known, else empty: a snapshot-of-HEAD mismatch then reads at a glance. */
const snapBase = (base: string | undefined): string => (base ? ` (snapshot base ${base.slice(0, 7)})` : '');

/** WARN text when the tested sha is not the worktree HEAD (and not the same tree); undefined when they agree or the tested sha is unknown; an unknown HEAD with a known tested sha warns (never OK). */
export function headWarn(ran: string | undefined, head: string | undefined, sameTree = false, base?: string): string | undefined {
  if (!ran) return undefined;
  if (!head) return `WARN: e2e tested sha ${ran.slice(0, 7)} but the worktree HEAD is unknown; this run is NOT proof for HEAD`;
  if (sameTree || !shaMismatch(head, ran)) return undefined;
  return `WARN: e2e tested sha ${ran.slice(0, 7)}${snapBase(base)} but the worktree HEAD is ${head.slice(0, 7)}; this run is NOT proof for HEAD`;
}

/** Loud tag for the `e2e ran on:` line when the tested sha is neither HEAD nor a same-tree snapshot of it (idea e2e-router-sha-mismatch); empty when the sha is unknown. */
export const headMismatchTag = (ran: string | undefined, head: string | undefined, base?: string): string =>
  ran && head ? ` [MISMATCH: tested ${ran.slice(0, 7)}${snapBase(base)}, HEAD is ${head.slice(0, 7)}; NOT proof for HEAD]` : '';

/**
 * headWarn for a run judged against the HEAD captured at submit time (idea e2e-router-sha-at-submit-1220): main moving during a long run
 * must not turn a run of the submitted commit into a mismatch. `endHead` (HEAD when the run finished) is only named in the text when it moved.
 */
export function headWarnAtSubmit(ran: string | undefined, submitHead: string | undefined, endHead: string | undefined, sameTree = false, base?: string): string | undefined {
  const w = headWarn(ran, submitHead, sameTree, base);
  if (!w || !ran || !submitHead || !endHead || !shaMismatch(submitHead, endHead)) return w;
  return `${w} (HEAD moved during the run, now ${endHead.slice(0, 7)})`;
}
