---
status: idea
added: 2026-12-12
priority: low
---

# visual:run: forward extra args and guard the capture manifest

Redo of the stale branch `visual-run-forward-args` (conflicts with main since the mode map was extracted into run-modes.ts; merge refused rc=8) combined with a real bug in the same file.

- **Files:** tools/visual/run.ts, tools/visual/run-modes.ts, tests/repo/visual-run-args.test.ts (new)
- **Goal 1:** `pnpm visual:regress -- --grep foo` ignores everything after the mode (`process.argv.slice(3)` is never read). Export a pure `visualArgs(argv)` (projects plus extra args, or a usage error for an unknown mode); spawn behind an import guard.
- **Goal 2:** after Playwright exits, run.ts reads `manifest.json` with a type cast; a malformed file or missing `entries` crashes and exits 1, hiding Playwright's real status. Add a pure `captureSummary(raw, out)` returning summary lines or one warning line, and always exit with Playwright's status.
- **Test:** visualArgs (extra args forwarded, unknown mode errors); captureSummary (valid entries, bad JSON, missing entries, non-array entries).
- **Acceptance:** a bad manifest prints a warning and the exit code equals Playwright's; no src/core. After this merges, delete the stale branch `visual-run-forward-args` and its worktree (coordinator).
