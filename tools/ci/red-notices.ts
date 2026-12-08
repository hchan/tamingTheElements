/**
 * Red notices: one redacted line per new red PC-gate failure set, in `<tte-gate>/red-notices.jsonl`.
 * `coord:show` lists unacknowledged ones. CLI: `tsx tools/ci/red-notices.ts list <dir>` `ack <id|all> <dir>`,
 * `brief <id> <dir>` (S-brief text) or `idea <id> <dir> [ideasBrainstormDir]` (writes one ideas/brainstorm file).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PcRun } from './pc-run';
import type { TriageResult } from './red-triage';
import { redact } from './redact';
import { localDate } from './local-date';

export interface RedNotice { id: string; at: string; sha: string; failed: string[]; acked: boolean; redmain: boolean; /** Stage, cause and parsed failing lines (max 10, redacted). */ detail?: string[] }

export const noticeFile = (dir: string): string => join(dir, 'red-notices.jsonl');
const key = (failed: readonly string[]): string => [...failed].sort().join('|');

/** Notices plus the count of lines that were not valid JSON (a torn line must stay visible). */
export function readNoticesWithTorn(dir: string): { notices: RedNotice[]; torn: number } {
  const notices: RedNotice[] = [];
  let torn = 0;
  if (!existsSync(noticeFile(dir))) return { notices, torn };
  for (const l of readFileSync(noticeFile(dir), 'utf8').split('\n')) {
    if (!l.trim()) continue;
    try { notices.push(JSON.parse(l) as RedNotice); } catch { torn++; }
  }
  return { notices, torn };
}

export const readNotices = (dir: string): RedNotice[] => readNoticesWithTorn(dir).notices;

/** Append a notice unless the newest notice has the same failure set (no repeats). Returns it, or null. */
export function addNotice(dir: string, n: { at: Date; sha: string; failed: readonly string[]; redmain: boolean; detail?: readonly string[] }): RedNotice | null {
  const all = readNotices(dir);
  const failed = n.failed.slice(0, 10).map(redact);
  const last = all[all.length - 1];
  if (last && key(last.failed) === key(failed)) return null;
  const notice: RedNotice = { id: `rn${String(all.length + 1)}`, at: n.at.toISOString(), sha: n.sha.slice(0, 7), failed, acked: false, redmain: n.redmain, ...(n.detail && n.detail.length > 0 ? { detail: n.detail.slice(0, 11).map(redact) } : {}) };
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
  const detail = (n.detail ?? []).map((l) => `\n  ${l}`).join('');
  return `${n.id} ${n.at} PC gate red at ${n.sha}: ${n.failed.join(', ')}${own}${detail}`;
}

export function noticesText(dir: string): string {
  const open = readNotices(dir).filter((n) => !n.acked);
  return open.length === 0 ? '(none)' : open.map(briefLine).join('\n');
}

export const findNotice = (dir: string, id: string): RedNotice | undefined => readNotices(dir).find((n) => n.id === id);

/** An S-brief for one red: failed files and where to read the log (no host, address or user). */
export function briefText(n: RedNotice): string {
  const files = n.failed.map((f) => `- ${f}`).join('\n');
  const own = n.redmain ? '\nredmain:fix already owns this red; check `pnpm pc:gate status` before starting.' : '';
  return redact(`Brief (S): fix the PC gate red ${n.id} seen at ${n.sha} on ${n.at}.\nFailing files:\n${files}\nLog: run \`pnpm pc:gate status\`, then read the newest gate-summary.json in the tte-gate directory.\nAcceptance: the same failing specs pass on merged main, then gate:commit.${own}\n`);
}

/** Write ideas/brainstorm/red-<id>-<sha>.md for a notice; returns the path. Frontmatter starts with `---`, status: idea. */
export function writeIdea(n: RedNotice, brainstormDir: string, today: Date = new Date()): string {
  const file = join(brainstormDir, `red-${n.id}-${n.sha}.md`);
  const body = `---\nstatus: idea\nsize: S\nadded: ${localDate(today)}\npriority: high\n---\n# Red ${n.id}: PC gate failures at ${n.sha}\n\n${briefText(n)}`;
  mkdirSync(brainstormDir, { recursive: true });
  writeFileSync(file, body);
  return file;
}

/** Brief text for one red PcRun: runId, failing file:line, log path (relative to the tte-gate dir) and suspect range. */
export function runBriefText(r: PcRun): string {
  const files = r.failing.length > 0 ? r.failing.map((f) => `- ${f}`).join('\n') : '- (none parsed; read the log)';
  const range = r.suspect.from ? `${r.suspect.from.slice(0, 7)}..${r.suspect.to.slice(0, 7)} (\`git log --oneline ${r.suspect.from.slice(0, 7)}..${r.suspect.to.slice(0, 7)}\`, ${String(r.suspect.count)} commits)` : `up to ${r.suspect.to.slice(0, 7)} (no last green sha)`;
  return redact(`Brief (S): fix the red ${r.kind} run ${r.runId} at ${r.sha.slice(0, 7)} (exit ${String(r.code)}${r.stage ? `, stage ${r.stage}` : ''}).\nFailing (file:line):\n${files}\nLog: ${r.logPath ?? '(none recorded)'} (in the tte-gate directory)\nSuspect range: ${range}\nAcceptance: merge the fix, re-run the same failing specs plus gate:commit on merged main (cap 3 rounds).\n`);
}

const slugOf = (runId: string): string => `red-run-${runId.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)}`;

/** Write ideas/brainstorm/red-run-<runId>.md once per runId. Returns the slug to store as `briefSlug`, or null (not red, already briefed, file exists). */
export function writeRunBrief(r: PcRun, brainstormDir: string, today: Date = new Date()): string | null {
  if (r.verdict !== 'red' || r.briefSlug) return null;
  const slug = slugOf(r.runId);
  const file = join(brainstormDir, `${slug}.md`);
  if (existsSync(file)) return null;
  mkdirSync(brainstormDir, { recursive: true });
  writeFileSync(file, `---\nstatus: idea\nsize: S\nadded: ${localDate(today)}\npriority: high\n---\n# Red run ${redact(r.runId)}: failures at ${r.sha.slice(0, 7)}\n\n${runBriefText(r)}`);
  return slug;
}

if (process.argv[1]?.endsWith('red-notices.ts')) {
  const [cmd, a, b, c] = process.argv.slice(2);
  const dir = cmd === 'ack' || cmd === 'brief' || cmd === 'idea' ? b : a;
  if (!dir) {
    process.stderr.write('usage: red-notices.ts list <dir> | ack <id|all> <dir> | brief <id> <dir> | idea <id> <dir> [brainstormDir]\n');
    process.exit(2);
  }
  if (cmd === 'brief' || cmd === 'idea') {
    const n = findNotice(dir, a ?? '');
    if (!n) { process.stderr.write('no such notice\n'); process.exit(1); }
    process.stdout.write(cmd === 'brief' ? briefText(n) : `${redact(writeIdea(n, c ?? resolve('ideas/brainstorm')))}\n`);
  } else process.stdout.write(cmd === 'ack' ? (ackNotice(dir, a ?? '') ? 'acked\n' : 'nothing to ack\n') : `${noticesText(dir)}\n`);
}

/** One notice line per triage result (class, top suspect, idea slug). */
export function triageLine(r: TriageResult): string {
  const top = r.suspects[0];
  return redact(`triage ${r.class}: ${top ? `top suspect ${top.sha.slice(0, 7)} ${top.subject}` : 'no suspect'}; idea ${r.ideaSlug}`);
}

/** Append the triage line as a notice (deduped by failure set like any notice). */
export function addTriageNotice(dir: string, n: { at: Date; sha: string; failed: readonly string[]; triage: TriageResult }): RedNotice | null {
  return addNotice(dir, { at: n.at, sha: n.sha, failed: n.failed, redmain: true, detail: [triageLine(n.triage)] });
}
