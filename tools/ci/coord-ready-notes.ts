/**
 * `ready.md` notes of the form `note: rc N <why>; ... requeue branch <b> ("subject")` (written by mq-runner-pure) go stale once
 * <b> is merged. Pure decision for `pnpm coord:show`: mark such a note `(already merged)` when `isAncestor(<b>)` is true.
 * An unknown branch (check false or throwing) keeps the note unchanged.
 */
const REQUEUE = /requeue branch (\S+)/;
export const MERGED_MARK = ' (already merged)';

/** Key of a merge-queue rejection note: branch + rc + subject; undefined for any other line. */
const NOTE_KEY = /^\s*note:\s*rc (\d+)\b.*requeue branch (\S+)(?: \("(.*)"\))?/;
export function rejectionKey(line: string): string | undefined {
  const m = NOTE_KEY.exec(line);
  return m ? `${m[2] ?? ''}|rc${m[1] ?? ''}|${m[3] ?? ''}` : undefined;
}

/** Drops rejection notes whose key is in `seen`; returns the new text and the keys shown for the first time (the caller persists them). */
export function dropSeenNotes(text: string, seen: ReadonlySet<string>): { text: string; fresh: string[]; hidden: number } {
  const fresh: string[] = [];
  let hidden = 0;
  const kept = text.split('\n').filter((line) => {
    const k = rejectionKey(line);
    if (k === undefined) return true;
    if (seen.has(k)) { hidden++; return false; }
    if (!fresh.includes(k)) fresh.push(k);
    return true;
  });
  return { text: kept.join('\n'), fresh, hidden };
}

export function markMergedNotes(text: string, isAncestor: (branch: string) => boolean): string {
  return text.split('\n').map((line) => {
    if (!/^\s*note:/.test(line) || line.endsWith(MERGED_MARK)) return line;
    const b = REQUEUE.exec(line)?.[1];
    if (!b) return line;
    try { return isAncestor(b) ? line + MERGED_MARK : line; } catch { return line; }
  }).join('\n');
}
