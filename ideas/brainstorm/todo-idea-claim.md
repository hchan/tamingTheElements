---
status: idea
added: 2026-11-27
---

# Atomic idea claim step (pnpm idea:claim)

- Goal: Stop builders duplicating work (size-check-stale-dist shipped four times, qa-stat-mismatch three times).
- Next step: Add pnpm idea:claim <slug>: atomically (mkdir lock or git mv under a lock) move ideas/brainstorm/<slug>.md to ideas/in-progress/, exit non-zero if already taken or done; builders must call it first, and the builder brief and pool:check must say so.
- Files likely touched: tools/coord/idea-claim.ts (new), package.json, ideas/README.md, .claude agent brief text, tests
- Size: M
- Sim-blocked: no
- Shared files: package.json, docs/REPO-MAP.md, ideas/README.md
