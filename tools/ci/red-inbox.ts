/** Append-only red inbox: `<git common dir>/tte-gate/red-inbox.jsonl`. One open row per alarm key; only a verdict closes it. */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseJsonl } from './jsonl-read';

export interface OpenRow { key: string; firstAt: string; lastAt: string; detail: string }
export interface CloseRow { key: string; closedAt: string; by: string }
export type InboxRow = OpenRow | CloseRow;

export function inboxPath(cwd: string = process.cwd()): string {
  const env = process.env.TTE_RED_INBOX;
  if (env) return env;
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
  return join(common, 'tte-gate', 'red-inbox.jsonl');
}

export function readInboxCounted(file: string): { rows: InboxRow[]; torn: number } {
  if (!existsSync(file)) return { rows: [], torn: 0 };
  let rejected = 0;
  const { rows, torn } = parseJsonl<InboxRow>(readFileSync(file, 'utf8'), (v) => {
    const r = v as InboxRow | null;
    if (r && typeof r.key === 'string') return r;
    rejected++;
    return undefined;
  });
  return { rows, torn: torn + rejected };
}

export function readInbox(file: string): InboxRow[] {
  return readInboxCounted(file).rows;
}

/** Lines that were torn or had no key (skipped by openKeys). */
export function tornCount(file: string = inboxPath()): number {
  return readInboxCounted(file).torn;
}

/** Open rows, newest first. A key closed and detected again opens a fresh row. */
export function openKeys(file: string = inboxPath()): OpenRow[] {
  const open = new Map<string, OpenRow>();
  for (const r of readInbox(file)) {
    if ('closedAt' in r) open.delete(r.key);
    else if (!open.has(r.key)) open.set(r.key, r);
  }
  return [...open.values()].sort((a, b) => b.firstAt.localeCompare(a.firstAt));
}

function append(file: string, row: InboxRow): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  appendFileSync(file, `${JSON.stringify(row)}\n`);
}

/** Opens the key unless it is already open (re-detecting changes nothing). Returns true when a row was written. */
export function openKey(file: string, key: string, at: string, detail: string): boolean {
  if (openKeys(file).some((r) => r.key === key)) return false;
  append(file, { key, firstAt: at, lastAt: at, detail });
  return true;
}

/** Closes every listed key that is open, reading the inbox once and appending once. Returns the keys closed. */
export function closeKeys(file: string, keys: readonly string[], at: string, by: string): string[] {
  const open = new Set(openKeys(file).map((r) => r.key));
  const closed = keys.filter((k) => open.delete(k));
  if (closed.length) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    appendFileSync(file, closed.map((key) => `${JSON.stringify({ key, closedAt: at, by })}\n`).join(''));
  }
  return closed;
}

/** Closes the key when open. Returns true when a row was written. */
export function closeKey(file: string, key: string, at: string, by: string): boolean {
  return closeKeys(file, [key], at, by).length === 1;
}
