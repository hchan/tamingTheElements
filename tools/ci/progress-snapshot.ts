/**
 * Hourly progress snapshot. One JSON line per UTC hour in `<worktree>/.scratch/progress-snapshot.jsonl`:
 * merges on main, ideas moved into ideas/done, and the current ideas/ folder counts. The progress-of-ideas
 * skill reads this file first so history survives and it stays fast. Read-only except that file.
 * Re-running within the same hour rewrites that hour's line (the hour is still in progress).
 * `pnpm` script is not wired (package.json is a shared file); run `corepack pnpm exec tsx tools/ci/progress-snapshot.ts`.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SNAPSHOT_FILE = '.scratch/progress-snapshot.jsonl';
export const IDEA_FOLDERS = ['brainstorm', 'in-progress', 'done', 'epics'] as const;

export interface Snapshot {
  /** UTC hour start, ISO 8601 with minutes and seconds zeroed, e.g. 2026-11-27T10:00:00Z. */
  readonly hour: string;
  readonly merges: number;
  readonly ideasDone: number;
  readonly folders: Readonly<Record<string, number>>;
}

/** UTC hour start for an instant, as an ISO string. */
export function hourKey(now: Date): string {
  return `${now.toISOString().slice(0, 13)}:00:00Z`;
}

/** The hour after `hour` (ISO), used as the exclusive git --until bound. */
export function nextHour(hour: string): string {
  return new Date(Date.parse(hour) + 3_600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Counts merge commits in `git log --merges --format=%ct%x09%s` output (one commit per non-empty line). */
export function countMerges(logText: string): number {
  return logText.split('\n').filter((l) => /^\d+\t/.test(l)).length;
}

/**
 * Counts distinct ideas/done/*.md paths in `git log --diff-filter=AR --name-only --format=%ct -- ideas/done` output.
 * Commit header lines are digits only; every other non-empty line is a path.
 */
export function countDoneMoves(logText: string): number {
  const paths = new Set<string>();
  for (const raw of logText.split('\n')) {
    const l = raw.trim();
    if (!l || /^\d+$/.test(l)) continue;
    if (l.startsWith('ideas/done/') && l.endsWith('.md')) paths.add(l);
  }
  return paths.size;
}

/** Counts .md idea files per folder from directory listings (folder name -> file names). */
export function folderCounts(listing: Readonly<Record<string, readonly string[]>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const folder of IDEA_FOLDERS) {
    out[folder] = (listing[folder] ?? []).filter((f) => f.endsWith('.md')).length;
  }
  return out;
}

export function buildSnapshot(hour: string, logs: { merges: string; done: string }, listing: Readonly<Record<string, readonly string[]>>): Snapshot {
  return { hour, merges: countMerges(logs.merges), ideasDone: countDoneMoves(logs.done), folders: folderCounts(listing) };
}

/** Parse snapshot JSONL leniently: bad lines are skipped. */
export function parseSnapshots(text: string): Snapshot[] {
  const out: Snapshot[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as Partial<Snapshot>;
      if (typeof o.hour === 'string' && Number.isFinite(Date.parse(o.hour)) && typeof o.merges === 'number' && typeof o.ideasDone === 'number') {
        out.push({ hour: o.hour, merges: o.merges, ideasDone: o.ideasDone, folders: o.folders ?? {} });
      }
    } catch {
      /* skip */
    }
  }
  return out;
}

/** Insert or replace the snapshot for its hour, keep lines in hour order, and return the new file text. */
export function upsertSnapshot(text: string, snap: Snapshot): string {
  const byHour = new Map<string, Snapshot>();
  for (const s of parseSnapshots(text)) byHour.set(s.hour, s);
  byHour.set(snap.hour, snap);
  const ordered = [...byHour.values()].sort((a, b) => Date.parse(a.hour) - Date.parse(b.hour));
  return ordered.map((s) => JSON.stringify(s)).join('\n') + '\n';
}

function git(cwd: string, args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
}

export function main(cwd: string = process.cwd(), now: Date = new Date()): number {
  const top = git(cwd, ['rev-parse', '--show-toplevel']).trim();
  if (!top) {
    process.stderr.write('not in a git repository\n');
    return 2;
  }
  const hour = hourKey(now);
  const window = ['--since', hour, '--until', nextHour(hour)];
  const logs = {
    merges: git(top, ['log', '--merges', ...window, '--format=%ct%x09%s']),
    done: git(top, ['log', '--diff-filter=AR', '--name-only', '--format=%ct', ...window, '--', 'ideas/done']),
  };
  const listing: Record<string, string[]> = {};
  for (const folder of IDEA_FOLDERS) {
    const dir = join(top, 'ideas', folder);
    listing[folder] = existsSync(dir) ? readdirSync(dir) : [];
  }
  const file = join(top, SNAPSHOT_FILE);
  mkdirSync(join(top, '.scratch'), { recursive: true });
  const prev = existsSync(file) ? readFileSync(file, 'utf8') : '';
  writeFileSync(file, upsertSnapshot(prev, buildSnapshot(hour, logs, listing)));
  return 0;
}

if (process.argv[1]?.endsWith('progress-snapshot.ts')) process.exit(main());
