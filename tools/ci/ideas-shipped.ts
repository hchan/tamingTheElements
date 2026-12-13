/**
 * `pnpm ideas:shipped`: read-only. Lists ideas in ideas/brainstorm and ideas/in-progress whose slug appears as
 * `(<slug>)` in a `Merge ... (<slug>)` merge-commit subject on main (`git log main --merges`), i.e. shipped ideas that
 * should move to ideas/done. One line per stale idea plus a count.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const FOLDERS = ['brainstorm', 'in-progress'];

/** Slugs named in the trailing `(<slug>)` or `(<slug>-wp)` of each `Merge ...` subject line. */
export function mergedSlugs(gitLog: string): Set<string> {
  const out = new Set<string>();
  for (const line of gitLog.split('\n')) {
    if (!line.startsWith('Merge')) continue;
    const m = /\(([a-z0-9][a-z0-9._-]*)\)\s*$/i.exec(line.trim());
    if (!m) continue;
    out.add(m[1]!);
    // `(<slug>-wp)` is the work-package merge subject for idea `<slug>`; only an exact `-wp` suffix is stripped, so `foo-bar` never matches `foo`.
    if (m[1]!.endsWith('-wp') && m[1]!.length > 3) out.add(m[1]!.slice(0, -3));
  }
  return out;
}

/** `ideas/<folder>/<slug>.md` paths whose slug was merged. */
export function staleIdeas(root: string, gitLog: string): string[] {
  const merged = mergedSlugs(gitLog);
  const out: string[] = [];
  for (const f of FOLDERS) {
    const dir = join(root, 'ideas', f);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      if (name.endsWith('.md') && name !== 'README.md' && merged.has(name.slice(0, -3))) out.push(`ideas/${f}/${name}`);
    }
  }
  return out;
}

export function main(root = process.cwd()): number {
  const log = execFileSync('git', ['log', 'main', '--merges', '--format=%s'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
  const stale = staleIdeas(root, log);
  for (const s of stale) console.log(`stale: ${s}`);
  console.log(`ideas:shipped ${stale.length}`);
  return 0;
}

const USAGE = 'usage: corepack pnpm exec tsx tools/ci/ideas-shipped.ts [--help]';

if (process.argv[1]?.endsWith('ideas-shipped.ts')) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(USAGE); process.exit(0); }
  if (args.length > 0) { console.error(`ideas-shipped: unknown argument ${args[0]}\n${USAGE}`); process.exit(2); }
  process.exit(main());
}
