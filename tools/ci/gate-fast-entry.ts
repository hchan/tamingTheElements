/**
 * `gate:fast` entry: applies the builder-worktree skip (gate-fast.ts shouldSkipBuilder, the single source of truth) BEFORE
 * cpu-slot, so a skipped run exits 3 with the NOT VERIFIED line without ever queueing for a slot (2026-12-12: two builders
 * waited about 26 min behind balance runs only to be told the gate was skipped). Otherwise it runs cpu-slot plus gate-fast.
 */
import { spawn } from 'node:child_process';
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

if (process.argv[1]?.endsWith('gate-fast-entry.ts')) {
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
