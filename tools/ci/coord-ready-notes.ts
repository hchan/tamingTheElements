/**
 * `ready.md` notes of the form `note: rc N <why>; ... requeue branch <b> ("subject")` (written by mq-runner-pure) go stale once
 * <b> is merged. Pure decision for `pnpm coord:show`: mark such a note `(already merged)` when `isAncestor(<b>)` is true.
 * An unknown branch (check false or throwing) keeps the note unchanged.
 */
const REQUEUE = /requeue branch (\S+)/;
export const MERGED_MARK = ' (already merged)';

export function markMergedNotes(text: string, isAncestor: (branch: string) => boolean): string {
  return text.split('\n').map((line) => {
    if (!/^\s*note:/.test(line) || line.endsWith(MERGED_MARK)) return line;
    const b = REQUEUE.exec(line)?.[1];
    if (!b) return line;
    try { return isAncestor(b) ? line + MERGED_MARK : line; } catch { return line; }
  }).join('\n');
}
