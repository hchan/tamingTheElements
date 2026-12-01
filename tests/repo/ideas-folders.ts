import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/** git does not track empty folders, so a fresh worktree has no ideas/in-progress/ while it is empty: a missing folder reads as empty. */
export const EMPTY_OK = 'in-progress';

export function ideaMdFiles(ideasDir: string, folder: string): string[] {
  const dir = resolve(ideasDir, folder);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : [];
}

/** Folder names under ideas/ (README excluded), with the empty-able in-progress folder counted as present when git left it out. */
export function ideaFolders(ideasDir: string): string[] {
  const names = readdirSync(ideasDir).filter((f) => f !== 'README.md');
  if (!names.includes(EMPTY_OK)) names.push(EMPTY_OK);
  return names.sort();
}
