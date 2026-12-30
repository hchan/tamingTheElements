import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { resolve } from 'node:path';
import { repoRoot } from '../repo/helpers/repo-root';

/** Runs a tools/sim CLI as its header says to. */
export function runTool(script: string, args: readonly string[]): SpawnSyncReturns<string> {
  return spawnSync(resolve(repoRoot, 'node_modules/.bin/tsx'), ['--tsconfig', 'tsconfig.app.json', `tools/sim/${script}`, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: 120_000,
  });
}
