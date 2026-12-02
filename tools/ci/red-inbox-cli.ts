/** `pnpm red:inbox`: the open red keys, newest first, one line each. */
import { inboxPath, openKeys, tornCount, type OpenRow } from './red-inbox';

export function inboxLines(rows: OpenRow[] = openKeys()): string[] {
  return rows.map((r) => `${r.key}  since ${r.firstAt}${r.detail ? `  ${r.detail}` : ''}`);
}

/** Full listing: open keys plus a warning when lines were unreadable. */
export function inboxListing(file: string = inboxPath()): string {
  const lines = inboxLines(openKeys(file));
  const torn = tornCount(file);
  if (torn > 0) lines.push(`${torn} unreadable inbox line(s)`);
  return lines.length === 0 ? 'red inbox: empty' : lines.join('\n');
}

if (process.argv[1]?.endsWith('red-inbox-cli.ts')) console.log(inboxListing());
