/**
 * Red notices: one redacted line per new red PC-gate failure set, in `<tte-gate>/red-notices.jsonl`.
 * `coord:show` lists unacknowledged ones. CLI: `tsx tools/ci/red-notices.ts list <dir>` or `ack <id|all> <dir>`.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { redact } from './redact';

export interface RedNotice { id: string; at: string; sha: string; failed: string[]; acked: boolean; redmain: boolean }

export const noticeFile = (dir: string): string => join(dir, 'red-notices.jsonl');
const key = (failed: readonly string[]): string => [...failed].sort().join('|');

export function readNotices(dir: string): RedNotice[] {
  if (!existsSync(noticeFile(dir))) return [];
  const out: RedNotice[] = [];
  for (const l of readFileSync(noticeFile(dir), 'utf8').split('\n')) {
    if (!l.trim()) continue;
    try { out.push(JSON.parse(l) as RedNotice); } catch { /* skip a torn line */ }
  }
  return out;
}

/** Append a notice unless the newest notice has the same failure set (no repeats). Returns it, or null. */
export function addNotice(dir: string, n: { at: Date; sha: string; failed: readonly string[]; redmain: boolean }): RedNotice | null {
  const all = readNotices(dir);
  const failed = n.failed.slice(0, 10).map(redact);
  const last = all[all.length - 1];
  if (last && key(last.failed) === key(failed)) return null;
  const notice: RedNotice = { id: `rn${String(all.length + 1)}`, at: n.at.toISOString(), sha: n.sha.slice(0, 7), failed, acked: false, redmain: n.redmain };
  mkdirSync(dir, { recursive: true });
  appendFileSync(noticeFile(dir), `${JSON.stringify(notice)}\n`);
  return notice;
}

export function ackNotice(dir: string, id: string): boolean {
  const all = readNotices(dir);
  let hit = false;
  for (const n of all) if (!n.acked && (id === 'all' || n.id === id)) { n.acked = true; hit = true; }
  if (hit) writeFileSync(noticeFile(dir), `${all.map((n) => JSON.stringify(n)).join('\n')}\n`);
  return hit;
}

export function briefLine(n: RedNotice): string {
  const own = n.redmain ? ' (redmain:fix owns it)' : '';
  return `${n.id} ${n.at} PC gate red at ${n.sha}: ${n.failed.join(', ')}${own}`;
}

export function noticesText(dir: string): string {
  const open = readNotices(dir).filter((n) => !n.acked);
  return open.length === 0 ? '(none)' : open.map(briefLine).join('\n');
}

if (process.argv[1]?.endsWith('red-notices.ts')) {
  const [cmd, a, b] = process.argv.slice(2);
  const dir = cmd === 'ack' ? b : a;
  if (!dir) {
    process.stderr.write('usage: red-notices.ts list <dir> | ack <id|all> <dir>\n');
    process.exit(2);
  }
  process.stdout.write(cmd === 'ack' ? (ackNotice(dir, a ?? '') ? 'acked\n' : 'nothing to ack\n') : `${noticesText(dir)}\n`);
}
