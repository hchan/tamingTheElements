// Nightly status helpers: which ideas/done files fixed a red (matched by the run's sha), and the reverify status lines.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { SHA_RE, type DoneIdea } from './nightly-status';

type Run = (cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) => { code: number; stdout: string };

/**
 * ideas/done/*.md added after the nightly's sha: `git log <sha>..main`, so only commits that descend from the run count (the old
 * `--since=finishedAt` clock compare mis-attributed ideas merged around the run). A sha that is not a full hash falls back to the
 * clock. Newest commit per file wins; git failure gives none, so the reds stay unclassified.
 */
export function readDoneIdeas(run: Run, repo: string, env: NodeJS.ProcessEnv, from: { readonly sha: string; readonly finishedAt: string }): DoneIdea[] {
  const range = SHA_RE.test(from.sha) ? [`${from.sha}..main`] : [`--since=${from.finishedAt}`];
  const r = run('git', ['log', ...range, '--name-only', '--format=%x01%h %cI', '--', 'ideas/done'], repo, env);
  if (r.code !== 0) return [];
  const seen = new Map<string, { sha: string; mergedAt: string }>();
  for (const block of r.stdout.split('\x01').slice(1)) {
    const [head = '', ...files] = block.split('\n');
    const [sha, mergedAt] = head.trim().split(' ');
    if (!sha || !mergedAt) continue;
    for (const f of files.map((x) => x.trim()).filter((x) => x.endsWith('.md'))) if (!seen.has(f)) seen.set(f, { sha, mergedAt });
  }
  const out: DoneIdea[] = [];
  for (const [f, v] of seen) {
    try { out.push({ slug: basename(f, '.md'), text: readFileSync(join(repo, f), 'utf8'), ...v }); } catch { /* deleted or unreadable */ }
  }
  return out;
}

/** One status line from `<statusDir>/reverify-status.json` (red-reverify-run.ts); a missing file says so, a broken one says unreadable. */
export function reverifyLines(statusDir: string): string[] {
  let raw: string;
  try { raw = readFileSync(join(statusDir, 'reverify-status.json'), 'utf8'); } catch { return ['reverify: no status recorded']; }
  try {
    const s = JSON.parse(raw) as { schema?: number; at?: string; outcome?: string; reason?: string; S?: string; B?: string; specs?: string[] };
    if (s.schema !== 1 || typeof s.outcome !== 'string') return ['reverify: unreadable status (bad schema)'];
    const sha = (v?: string): string => (v ?? '?').slice(0, 9);
    const where = s.S ? ` for ${sha(s.B)} at ${sha(s.S)}` : '';
    const specs = s.specs && s.specs.length > 0 ? ` | specs ${s.specs.join(' ')}` : '';
    return [`reverify: ${s.outcome} at ${s.at ?? '?'}${where}${s.reason ? ` (${s.reason})` : ''}${specs}`];
  } catch { return ['reverify: unreadable status (bad json)']; }
}
