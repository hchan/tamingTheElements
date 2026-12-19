---
status: done
priority: medium
added: 2026-12-17
---

# ARCHITECTURE / DETERMINISM / NETCODE claims pinned

Checked docs/ARCHITECTURE.md, docs/DETERMINISM.md and docs/NETCODE.md against the code: every cited repo path and linked doc exists, the
50 Hz / `TICK_MS` 20 claim, the allowed Math list and the banned lists against `eslint.config.js`, the RNG stream names, and the lockstep
constants (input delay 2 to 4, 64 inputs per packet, 4 hashes, hash interval 50, timeout 250 ticks, hash history 64, Arena window 8).
No statement was stale. `tests/repo/architecture-docs-claims.test.ts` pins them (mutation proof: changing the timeout constant fails it).
No REPO-MAP change was needed (`tests/repo/repo-map.test.ts` has one failure here that is unrelated: `.scratch/` is absent in a fresh worktree).
