---
status: done
added: 2026-11-30
sim: no
size: S
priority: high
---

# `pnpm nightly:push --dry-run`: exercise the 02:00 push decision by day

Problem: `nightly:fix --dry-run` prints "nothing to do" and never reaches the push decision (nightly-push.ts: push scope, tip fallback,
second chance), so those paths are unproven until 02:00 and a failed night costs 24 h.
Fix: `tools/ci/nightly-push-dry.ts` runs the real `pushCleanNight` / `pushLastGreen` against current main with a wrapped runner: status
files are copied to `.scratch/nightly-push-dry/` (the real ones are never written), `git push` is rewritten to `git push --dry-run`
with the same argv, `gh`, the nightly worktree and `gate:commit` are stubbed, `git fetch` is real. Prints the verdict and the exact
push command it would run. Refuses to run without `--dry-run`. Status-file reason line: show the blockers now; use `pushReason` once
nightly-status-reason-on-early-exit lands.
Test: tests/repo/nightly-push-dry.test.ts with a fake runner: every push argv built contains `--dry-run`, the real status dir is
untouched, the printed command equals `pushArgsFor(sha)`, a missing flag exits 2.
