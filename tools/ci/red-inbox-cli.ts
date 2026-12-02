/** `pnpm red:inbox`: the open red keys, newest first, one line each. */
import { readE2eRedInbox, type RedRow } from './e2e-red-inbox';
import { inboxPath, openKeys, tornCount, type OpenRow } from './red-inbox';

export function inboxLines(rows: OpenRow[] = openKeys()): string[] {
  return rows.map((r) => `${r.key}  since ${r.firstAt}${r.detail ? `  ${r.detail}` : ''}`);
}

/** One line per e2e red row; `unreadable > 0` is shown so `files: []` is not read as "no reds". */
export function e2eRedLines(rows: RedRow[]): string[] {
  return rows.map((r) => {
    const what = r.unreadable && r.unreadable > 0 ? `reports unreadable: ${r.unreadable}` : r.files.join(', ');
    return `e2e red  ${r.at}  ${r.lane}/${r.machine}  exit ${r.code}${what ? `  ${what}` : ''}`;
  });
}

/** Full listing: open keys, e2e red rows, plus a warning when lines were unreadable. */
export function inboxListing(file: string = inboxPath(), e2eRows: RedRow[] = []): string {
  const lines = [...inboxLines(openKeys(file)), ...e2eRedLines(e2eRows)];
  const torn = tornCount(file);
  if (torn > 0) lines.push(`${torn} unreadable inbox line(s)`);
  return lines.length === 0 ? 'red inbox: empty' : lines.join('\n');
}

if (process.argv[1]?.endsWith('red-inbox-cli.ts')) console.log(inboxListing(inboxPath(), readE2eRedInbox(process.cwd())));
