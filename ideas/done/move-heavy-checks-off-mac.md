---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
---

# move-heavy-checks-off-mac

**Goal:** Route builder typecheck/eslint/vitest bursts to the PC cpu lane where possible (see ideas/in-progress/run-unit-gate-on-pc.md).

**Why:** These bursts are the real Mac load and limit how many builders can run.

**Acceptance:** check:builder can offload to the PC with Mac fallback; test pins the routing; no host literals in the repo.

**What shipped (2026-11-28, wp-move-heavy-checks-off-mac, partial):** `check:builder` is a `pc-first` (fallback `mac`) row in `tools/ci/offload-routes.json`, and `tools/ci/check-builder-route.ts` holds the pure policy (PC only when a remote is configured, reachable and the tree is committed; Mac fallback only on exits 94/95, a red is final), pinned by `tests/repo/check-builder-route.test.ts`. Not shipped: the remote execution itself (a unit-lane job kind that runs vitest related + tsc + eslint on a committed sha, and the `check-builder.ts` wiring); `pc-job.ts` only knows the fixed `gate:commit` command.
