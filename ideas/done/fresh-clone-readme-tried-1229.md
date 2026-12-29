---
status: done
added: 2026-12-29
priority: medium
---

# Follow the README from a fresh clone, for real

The README "Quickstart" and "To test" steps had only been checked by reading code.

## Goal

Make a true `file://` clone with no node_modules, no `.claude/*.on` files and no `tte.remote`, follow the README
literally, and fix documentation faults or checks that wrongly depend on the owner's machine.

## Outcome

Tried on macOS with an empty HOME and a PATH of Node and the system tools only (no Homebrew).

- Worked: `nvm use`, `corepack enable` (into a scratch directory), `corepack pnpm install`, `dev` and `preview`
  (HTTP 200), `build`, `playwright install --dry-run`, and `pnpm e2e -- --list` (502 tests listed, run locally).
- Failed: `corepack pnpm gate:commit` exited 1. The `test` step had 4 failures in 3 files and 38414 passes, and the
  gate stopped there, so `depcruise`, `test:dom`, `test:legacy` and `size:check` were not run.
- README wording fixed for what the run showed (see the Quickstart section).

The failures are NOT fixed (the builder was told to start no new work):

1. `tests/repo/gpu-ctl-py.test.ts`: the system `python3` (3.9) has no `os.waitid`, which `tools/gpu-queue/ctl.py`
   uses. A newer Homebrew `python3` has it. The test should skip, or the need should be stated.
2. `tests/repo/gpu-queue-raw-client.test.ts`: two tests timed out after 240 s. Probably the same cause; not checked.
3. `tests/repo/disk-guard-finished-agents.test.ts`: `disk-guard-tick.sh go` exited non-zero. Cause not looked into.

Not tried: browser installation, `pnpm e2e` and `test:browser` runs, a clone from GitHub itself, Linux, Windows.

The three failures were followed up in `fresh-clone-gate-passes-1229`.
