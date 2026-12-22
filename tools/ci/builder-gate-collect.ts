/** `tsx tools/ci/builder-gate-collect.ts`: prints PASS/FAIL once for each finished `check:builder --pc-only` job in the ledger (called by coord:tick). */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { collectBuilderGates, ledgerFile, realHead, realMqAdd } from './builder-gate-ledger';
import { UNIT_LANE } from './gate-pc';
import { ownerId } from '../gpu-queue/client';
import { realQueue } from './pc-gate-real';
import { redact } from './redact';

export function gateDir(repo: string): string {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repo, encoding: 'utf8', timeout: 30_000 });
  return join(r.stdout.trim(), 'tte-gate');
}

/** Test seam: defaults are the real checkout, PC queue and mq-add. */
export interface CollectMainDeps {
  repo?: string;
  makeQueue?: typeof realQueue;
  mqAdd?: typeof realMqAdd;
  head?: typeof realHead;
}

export async function main(argv: readonly string[] = process.argv.slice(2), deps: CollectMainDeps = {}): Promise<number> {
  if (argv.length > 0) { console.error('usage: builder-gate-collect.ts (no arguments)'); return 2; }
  const repo = deps.repo ?? resolve(import.meta.dirname, '../..');
  const makeQueue = deps.makeQueue ?? realQueue;
  const dir = gateDir(repo);
  if (!existsSync(ledgerFile(dir))) return 0;
  const queue = makeQueue(process.env, repo, UNIT_LANE);
  const byOwner = new Map<string, ReturnType<typeof makeQueue>>();
  const queueFor = (owner: string | undefined): ReturnType<typeof makeQueue> => {
    if (!owner) return queue;
    let q = byOwner.get(owner);
    if (!q) { q = makeQueue({ ...process.env, TTE_JOBS_OWNER: owner }, repo, UNIT_LANE); byOwner.set(owner, q); }
    return q;
  };
  await collectBuilderGates({
    dir, queue, queueFor,
    /** `worktree-<name>` branches ran in `<repo>/.claude/worktrees/<name>` (ownerId falls back to the path when that is gone). */
    ownerFromBranch: (b) => (b.startsWith('worktree-') ? ownerId(process.env, join(repo, '.claude', 'worktrees', b.slice('worktree-'.length))) : undefined),
    mqAdd: deps.mqAdd ?? realMqAdd,
    head: deps.head ?? realHead,
    out: (l) => { console.log(redact(l)); },
    log: async (id) => {
      const dest = join(repo, '.scratch', 'builder-gate', id.replace(/[^\w.-]/g, '_'));
      await queue.fetch(id, dest);
      const lg = join(dest, 'output.log');
      return existsSync(lg) ? readFileSync(lg, 'utf8') : '';
    },
  });
  return 0;
}

if (process.argv[1]?.endsWith('builder-gate-collect.ts')) void main().then((c) => process.exit(c));
