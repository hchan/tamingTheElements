/** `pnpm red:inbox`: the open red keys, newest first, one line each. */
import { openKeys, type OpenRow } from './red-inbox';

export function inboxLines(rows: OpenRow[] = openKeys()): string[] {
  return rows.map((r) => `${r.key}  since ${r.firstAt}${r.detail ? `  ${r.detail}` : ''}`);
}

if (process.argv[1]?.endsWith('red-inbox-cli.ts')) {
  const lines = inboxLines();
  console.log(lines.length === 0 ? 'red inbox: empty' : lines.join('\n'));
}
