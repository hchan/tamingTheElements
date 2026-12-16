---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# Merge queue: run depcruise for new or changed src/**/*.test.ts

Two probe-test branches merged on 2026-12-16 with depcruise layering errors (src/game test importing src/ui, then the reverse). The builder check now runs depcruise (builder-check-depcruise-1216), but merge:queue under no-laptop-gates runs typecheck only, so a branch that skipped the builder check still reaches main.

Open: should tools/ci/merge-queue.ts run `pnpm depcruise` when the diff adds or changes a file under src/**/*.test.ts, given it adds a few seconds on the Mac?

Resolved 2026-12-16: measured `pnpm depcruise` at 4.3 s wall on the Mac; yes. Skip mode (no-laptop-gates) in postMergeSteps now adds it when a src/**/*.test.ts changed.
