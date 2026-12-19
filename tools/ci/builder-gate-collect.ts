/** `tsx tools/ci/builder-gate-collect.ts`: prints PASS/FAIL once for each finished `check:builder --pc-only` job in the ledger (called by coord:tick). */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { collectBuilderGates, ledgerFile, realMqAdd } from './builder-gate-ledger';
import { UNIT_LANE } from './gate-pc';
import { realQueue } from './pc-gate-real';
import { redact } from './redact';

export function gateDir(repo: string): string {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repo, encoding: 'utf8', timeout: 30_000 });
  return join(r.stdout.trim(), 'tte-gate');
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  if (argv.length > 0) { console.error('usage: builder-gate-collect.ts (no arguments)'); return 2; }
  const repo = resolve(import.meta.dirname, '../..');
  const dir = gateDir(repo);
  if (!existsSync(ledgerFile(dir))) return 0;
  const queue = realQueue(process.env, repo, UNIT_LANE);
  await collectBuilderGates({
    dir, queue, mqAdd: realMqAdd,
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
