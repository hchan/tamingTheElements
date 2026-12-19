/** Warn-only helper for coord:tick: untracked idea files in the main checkout (never deletes or edits anything). */
const MAX_NAMED = 5;

/** One warning line from `git status --porcelain -- ideas/` output, or null when no untracked (`?? `) entries exist. */
export function strayIdeasLine(porcelain: string): string | null {
  const files = porcelain
    .split('\n')
    .filter((l) => l.startsWith('?? '))
    .map((l) => l.slice(3).trim().replace(/^"(.*)"$/, '$1'))
    .filter((f) => f !== '');
  if (files.length === 0) return null;
  const named = files.slice(0, MAX_NAMED).join(', ');
  const more = files.length > MAX_NAMED ? ` (+${String(files.length - MAX_NAMED)} more)` : '';
  return `WARN stray untracked idea files in main (${String(files.length)}): ${named}${more}; move into a worktree commit or delete`;
}
