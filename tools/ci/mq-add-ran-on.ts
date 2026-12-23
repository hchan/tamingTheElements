/**
 * mq-add.sh step: print the branch's latest `e2e ran on:` line (best effort). Looks at the newest `e2e ran on:` line in the
 * worktree's `.scratch/*.log|txt|out` files, else rebuilds one from `.scratch/e2e-result.json`; else "no ran-on line found" only when the diff touches e2e specs, src/game or src/ui (otherwise nothing).
 * `tsx tools/ci/mq-add-ran-on.ts <worktree dir>`; never fails the add.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export const NO_RAN_ON = 'mq-add: no ran-on line found (expected `e2e ran on:` in .scratch/*.log|txt|out or .scratch/e2e-result.json; this diff touches e2e specs, src/game or src/ui)';

/** True when the changed files are ones an `e2e ran on:` line is expected for: e2e specs, src/game, src/ui. */
export function e2eOwed(files: readonly string[]): boolean {
  return files.some((f) => f.startsWith('tests/e2e/') || f.startsWith('src/game/') || f.startsWith('src/ui/'));
}

/** Last `e2e ran on:` line in the text, trimmed; undefined when none. */
export function lastRanOnLine(text: string): string | undefined {
  let last: string | undefined;
  for (const l of text.split('\n')) {
    const i = l.indexOf('e2e ran on:');
    if (i >= 0) last = l.slice(i).trim();
  }
  return last;
}

/** A `ran on` line rebuilt from the typed e2e result JSON text; undefined when unusable. */
export function lineFromResult(json: string): string | undefined {
  try {
    const r = JSON.parse(json) as { machine?: unknown; lane?: unknown; runSha?: unknown; exit?: unknown; code?: unknown };
    if (typeof r.machine !== 'string' || typeof r.runSha !== 'string') return undefined;
    const exit = typeof r.exit === 'number' ? r.exit : r.code;
    return `e2e ran on: ${r.machine === 'pc' ? 'PC' : r.machine} (${String(r.lane ?? '?')} lane, sha ${r.runSha.slice(0, 7)}) -> exit ${String(exit ?? '?')} (from .scratch/e2e-result.json)`;
  } catch {
    return undefined;
  }
}

/** The line mq-add prints for the worktree dir. */
/** `owed` false (no e2e spec, src/game or src/ui change) turns the not-found case into an empty string (print nothing). */
export function ranOnReport(dir: string, owed = true): string {
  const scratch = join(dir, '.scratch');
  try {
    const files = readdirSync(scratch)
      .filter((f) => /\.(log|txt|out)$/.test(f))
      .map((f) => ({ f, t: statSync(join(scratch, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    for (const { f } of files) {
      const line = lastRanOnLine(readFileSync(join(scratch, f), 'utf8'));
      if (line) return `mq-add: latest ${line}`;
    }
    const res = join(scratch, 'e2e-result.json');
    if (existsSync(res)) {
      const line = lineFromResult(readFileSync(res, 'utf8'));
      if (line) return `mq-add: latest ${line}`;
    }
  } catch {
    /* best effort */
  }
  return owed ? NO_RAN_ON : '';
}

if (process.argv[1]?.endsWith('mq-add-ran-on.ts')) {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some((a) => a.startsWith('-'))) {
    console.error('usage: tsx tools/ci/mq-add-ran-on.ts [worktree dir] (unknown flag or extra argument)');
    process.exit(2);
  }
  const dir = args[0] ?? process.cwd();
  let owed = true;
  try {
    const out = execFileSync('git', ['diff', '--name-only', 'refs/heads/main...HEAD'], { cwd: dir, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'ignore'] });
    owed = e2eOwed(out.split('\n').filter(Boolean));
  } catch {
    /* unknown diff: keep the message */
  }
  const line = ranOnReport(dir, owed);
  if (line) console.log(line);
}
