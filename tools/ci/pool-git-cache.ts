/**
 * `pool:check --next` asked `git log --oneline [-N] --grep=<slug> main` once per idea (500+ full-history scans, about 46 s of a 60 s run).
 * `withLogGrepCache` answers those from ONE `git log --format='%h %s' main`; every other call passes through unchanged.
 */
import type { Git } from './pool-done';

/** Matches `log --oneline [-N] --grep=<text> main` and returns [N or undefined, text]. */
export function parseGrepLog(args: readonly string[]): { limit: number | undefined; text: string } | undefined {
  if (args[0] !== 'log' || args[1] !== '--oneline' || args[args.length - 1] !== 'main') return undefined;
  const mid = args.slice(2, -1);
  let limit: number | undefined;
  let text: string | undefined;
  for (const a of mid) {
    const n = /^-(\d+)$/.exec(a);
    if (n) limit = Number(n[1]);
    else if (a.startsWith('--grep=') && text === undefined) text = a.slice('--grep='.length);
    else return undefined;
  }
  // Only plain slugs: a regex-special grep would not equal a substring test.
  return text !== undefined && /^[A-Za-z0-9_-]+$/.test(text) ? { limit, text } : undefined;
}

/** Matches `log -1 --format=%H --since=<d> main -- <path>` (allFilesTouchedSince). */
export function parseSinceLog(args: readonly string[]): { since: string; path: string } | undefined {
  const [log, one, fmt, since, main, dd, path] = args;
  if (args.length !== 7 || log !== 'log' || one !== '-1' || fmt !== '--format=%H' || main !== 'main' || dd !== '--' || !since?.startsWith('--since=')) return undefined;
  return path !== undefined && /^[\w@./-]+$/.test(path) ? { since: since.slice('--since='.length), path } : undefined; // plain path or directory only, no pathspec magic
}

/**
 * Subject-only matching is enough: callers keep only lines whose subject ends in `(<slug>)`, which a body-only grep hit cannot produce.
 * Lines come newest first, as `git log` prints them, so `-N` is the first N matches.
 */
export function withLogGrepCache(git: Git): Git {
  let lines: string[] | undefined;
  const touched = new Map<string, string[]>(); // --since value -> files changed on main since then
  return (args, input, binary) => {
    const s = parseSinceLog(args);
    if (s) {
      let files = touched.get(s.since);
      if (!files) {
        files = git(['log', `--since=${s.since}`, '--name-only', '--format=', 'main']).split('\n').map((l) => l.trim()).filter(Boolean);
        touched.set(s.since, files);
      }
      return files.some((f) => f === s.path || f.startsWith(`${s.path.replace(/\/$/, '')}/`)) ? 'x\n' : '';
    }
    const p = parseGrepLog(args);
    if (!p) return git(args, input, binary);
    lines ??= git(['log', '--format=%h %s', 'main']).split('\n').filter(Boolean);
    const hits = lines.filter((l) => l.includes(p.text));
    return `${(p.limit === undefined ? hits : hits.slice(0, p.limit)).join('\n')}\n`;
  };
}
