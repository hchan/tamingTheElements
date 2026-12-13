/**
 * Red inbox for routed e2e runs (idea e2e-red-inbox): a short e2e red used to be visible only in the builder's worktree. Every
 * non-zero router exit appends one JSON line to `<git common dir>/tte-gate/e2e-red-inbox.jsonl` (shared by all worktrees, no host data).
 * `TTE_E2E_RED_INBOX` overrides the file (tests). Both helpers never throw; the router's exit code is not theirs to change.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { failuresFromJson } from './e2e-report';
import { resultFiles } from './e2e-failure-detail';
import { rejectArgs } from '../assets/bake-rig-args';

export const INBOX_MAX_FILES = 10;
export interface RedRow {
  at: string;
  sha: string;
  branch: string;
  lane: string;
  machine: string;
  code: number;
  files: string[];
  /** Failing test titles, same order as `files` (optional: rows written before 2026-12-02 have none). */
  titles?: string[];
  worktree: string;
  /** Set only when report files existed and every one was unreadable: `files: []` then does not mean "no reds". */
  unreadable?: number;
}

type Env = Readonly<Record<string, string | undefined>>;

const git = (cwd: string, args: string[]): string => {
  const g = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return g.status === 0 ? g.stdout.trim() : '';
};

export function inboxPath(cwd: string, env: Env = process.env): string {
  const o = env['TTE_E2E_RED_INBOX'];
  if (o) return resolve(cwd, o);
  const common = git(cwd, ['rev-parse', '--git-common-dir']) || '.git';
  return join(isAbsolute(common) ? common : resolve(cwd, common), 'tte-gate', 'e2e-red-inbox.jsonl');
}

/** Failing `file:line` entries (max 10, flaky-passed excluded) from the report files the router reads. */
export function failingFiles(cwd: string, env: Env, sinceMs: number): string[] {
  return failingReport(cwd, env, sinceMs).files;
}

/** As `failingFiles`, plus titles (same order) and how many existing reports were unreadable (each also warns on stderr) and how many were read. */
export function failingReport(cwd: string, env: Env, sinceMs: number): { files: string[]; titles: string[]; unreadable: number; readable: number } {
  const out: { file: string; title: string }[] = [];
  let unreadable = 0;
  let readable = 0;
  for (const f of resultFiles(env, cwd, sinceMs)) {
    if (!existsSync(f)) continue;
    try {
      const j = JSON.parse(readFileSync(f, 'utf8')) as Parameters<typeof failuresFromJson>[0];
      for (const d of failuresFromJson(j)) {
        const k = `${d.file}:${String(d.line)}`;
        if (!d.passedOnRetry && !out.some((o) => o.file === k)) out.push({ file: k, title: d.title });
      }
      readable++;
      if (out.length > 0) break;
    } catch (e) {
      unreadable++;
      process.stderr.write(`e2e-red-inbox: unreadable report ${f} (${e instanceof Error ? e.message : 'error'})\n`);
    }
  }
  const top = out.slice(0, INBOX_MAX_FILES);
  return { files: top.map((t) => t.file), titles: top.map((t) => t.title), unreadable, readable };
}

/** Append a row for a non-zero exit. Exit 0 appends nothing. Never throws: one warning line on failure. */
export function appendE2eRed(cwd: string, code: number, info: { machine: string; lane: string; sha: string }, env: Env = process.env): void {
  if (code === 0) return;
  if (env['VITEST'] && !env['TTE_E2E_RED_INBOX']) return; // unit tests must not write the shared inbox
  try {
    const rep = failingReport(cwd, env, Date.now() - 2 * 3600_000);
    const row: RedRow = {
      at: new Date().toISOString(),
      sha: info.sha,
      branch: git(cwd, ['branch', '--show-current']),
      lane: info.lane,
      machine: info.machine,
      code,
      files: rep.files,
      titles: rep.titles,
      worktree: cwd,
      ...(rep.unreadable > 0 && rep.readable === 0 ? { unreadable: rep.unreadable } : {}),
    };
    const f = inboxPath(cwd, env);
    mkdirSync(dirname(f), { recursive: true });
    appendFileSync(f, `${JSON.stringify(row)}\n`);
  } catch (e) {
    process.stderr.write(`e2e-red-inbox: not written (${e instanceof Error ? e.message : 'error'})\n`);
  }
}

export const TITLE_MAX = 80;

/** First failing test title, cut to TITLE_MAX chars with an ellipsis; '' when the row has none (older rows). */
export function firstTitle(row: RedRow): string {
  const t = (row.titles?.[0] ?? '').replace(/\s+/g, ' ').trim();
  return t.length > TITLE_MAX ? `${t.slice(0, TITLE_MAX - 3)}...` : t;
}

/** One human line per row: `<at> <lane>/<machine> exit N <file:line> "<title>" (+N more)`. Rows without titles print as before. */
export function redRowLine(row: RedRow): string {
  const files = row.files;
  const title = firstTitle(row);
  const first = files[0] ?? '(no failing spec found)';
  const more = files.length > 1 ? ` (+${String(files.length - 1)} more)` : '';
  return `${row.at} ${row.lane}/${row.machine} exit ${String(row.code)} ${first}${title ? ` "${title}"` : ''}${more}`;
}

/** Read the inbox rows, oldest first; [] when absent or unreadable. */
export function readE2eRedInbox(cwd: string, env: Env = process.env): RedRow[] {
  try {
    return readFileSync(inboxPath(cwd, env), 'utf8')
      .split('\n')
      .filter((l) => l.trim() !== '')
      .flatMap((l) => {
        try {
          return [JSON.parse(l) as RedRow];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

export const e2eRedInboxLines = (cwd: string, env: Env = process.env): string[] => readE2eRedInbox(cwd, env).map(redRowLine);

if (process.argv[1]?.endsWith("e2e-red-inbox.ts")) {
  rejectArgs(process.argv.slice(2), "tsx tools/ci/e2e-red-inbox.ts");
  const lines = e2eRedInboxLines(process.cwd());
  console.log(lines.length === 0 ? "e2e red inbox: empty" : lines.join("\n"));
}
