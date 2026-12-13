---
status: done
added: 2026-12-13
priority: medium
---

# oracle:restore validates argv and reports spawn failures

`tools/oracle/restore.ts` had no argv check: `pnpm oracle:restore --help` ran the real tool, whose `rmSync(out)` deleted `.oracle/`
(or `TTE_ORACLE_DIR`) before re-extracting. It also called `archive.stderr.toString()`, a TypeError when git or tar could not spawn
(status null, stderr null), hiding `archive.error`.

Done: `main(argv, deps)` seam; `rejectArgs` (`--help`/`-h` exit 0, anything else exit 2) runs before any filesystem work; a failed
spawn prints `error.message` (or the exit status) and exits 1. Tests: `tests/repo/oracle-restore-argv.test.ts`.
