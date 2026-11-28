---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: S
---

# move-heavy-checks-off-mac

**Goal:** Route builder typecheck/eslint/vitest bursts to the PC cpu lane where possible (see ideas/in-progress/run-unit-gate-on-pc.md).

**Why:** These bursts are the real Mac load and limit how many builders can run.

**Acceptance:** check:builder can offload to the PC with Mac fallback; test pins the routing; no host literals in the repo.
