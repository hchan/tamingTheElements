// Lists e2e verifications owed because the PC short lane was starved: open ideas (brainstorm, in-progress) that name an owed run and
// carry a `corepack pnpm e2e -- <spec>` command. Read-only; runs no browser. Usage: tsx tools/ci/e2e-owed-runs.ts
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rejectArgs } from '../assets/bake-rig-args';

export interface OwedRun { slug: string; command: string; spec: string }

const CMD = /corepack pnpm e2e -- ([^\s`;]+)([^`;\n]*)/g;

/** Owed runs in one idea body: only ideas whose slug or text says "owed" count; one row per distinct command. */
export function parseOwedRuns(slug: string, body: string): OwedRun[] {
  if (!/owed/i.test(slug) && !/\bowed\b/i.test(body)) return [];
  const seen = new Set<string>();
  const out: OwedRun[] = [];
  for (const m of body.matchAll(CMD)) {
    const spec = m[1] ?? '';
    const command = `corepack pnpm e2e -- ${spec}${m[2] ?? ''}`.trim();
    if (seen.has(command)) continue;
    seen.add(command);
    out.push({ slug, command, spec });
  }
  return out;
}

/** Scans the open idea folders under root (the repo root); ideas/done is never read. */
export function collectOwedRuns(root: string): OwedRun[] {
  const out: OwedRun[] = [];
  for (const dir of ['brainstorm', 'in-progress']) {
    const base = join(root, 'ideas', dir);
    let names: string[] = [];
    try { names = readdirSync(base).filter((n) => n.endsWith('.md')).sort(); } catch { continue; }
    for (const n of names) out.push(...parseOwedRuns(n.slice(0, -3), readFileSync(join(base, n), 'utf8')));
  }
  return out;
}

export function formatOwedRuns(runs: readonly OwedRun[]): string {
  if (runs.length === 0) return 'e2e owed runs: none';
  return [`e2e owed runs: ${runs.length}`, ...runs.map((r) => `- ${r.slug}: ${r.command}`)].join('\n');
}

if (process.argv[1]?.endsWith('e2e-owed-runs.ts')) {
  rejectArgs(process.argv.slice(2), 'tsx tools/ci/e2e-owed-runs.ts');
  console.log(formatOwedRuns(collectOwedRuns(process.cwd())));
}
