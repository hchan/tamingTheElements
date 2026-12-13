/**
 * `gate:fast` entry: applies the builder-worktree skip (gate-fast.ts shouldSkipBuilder, the single source of truth) BEFORE
 * cpu-slot, so a skipped run exits 3 with the NOT VERIFIED line without ever queueing for a slot (2026-12-12: two builders
 * waited about 26 min behind balance runs only to be told the gate was skipped). Otherwise it runs cpu-slot plus gate-fast.
 */
import { spawn } from 'node:child_process';
import { usageExit } from './flag-arg';
import { skipVerdict } from './gate-fast';

export type EntryDeps = {
  skip: () => boolean;
  log: (line: string) => void;
  /** Runs cpu-slot -- gate-fast; only reached when the gate is not skipped. */
  runSlotted: (argv: string[]) => Promise<number>;
};

/** Pure order: the skip decision first; the slot acquirer (runSlotted) is never called on a skip. */
export async function entry(argv: string[], d: EntryDeps): Promise<number> {
  if (d.skip()) {
    const v = skipVerdict();
    d.log(v.line);
    return v.code;
  }
  return d.runSlotted(argv);
}

/** The flags gate-fast.ts and gate-pc.ts read; anything else is a typo and exits 2 with a usage line (before the skip check or any slot wait). */
export function gateFastArgsExit(argv: readonly string[]): 2 | undefined {
  return usageExit(argv, 'usage: tsx tools/ci/gate-fast-entry.ts [--base <ref>] [--force] [--pc | --mac]', ['--force', '--pc', '--mac'], ['--base']);
}

if (process.argv[1]?.endsWith('gate-fast-entry.ts')) {
  const bad = gateFastArgsExit(process.argv.slice(2));
  if (bad) process.exit(bad);
  void import('./gate-fast').then(({ builderSkipNow }) =>
    entry(process.argv.slice(2), {
      skip: builderSkipNow,
      log: (l) => console.log(l),
      runSlotted: (argv) =>
        new Promise((res) => {
          const c = spawn('tsx', ['tools/ci/cpu-slot.ts', '--', 'tsx', 'tools/ci/gate-fast.ts', ...argv], { stdio: 'inherit' });
          c.on('close', (code) => res(code ?? 1));
        }),
    }).then((c) => process.exit(c)),
  );
}
