---
status: done
added: 2026-11-30
sim: no
size: small
---

# Review minors: pool-claim-lock (B10)

Minors from the B10 review (merged), filed from the builder/queue/e2e epic.

- Stale-lock double-entry race in `tools/ci/pool-claim-lock.ts`: after the stale lock is renamed away, check the owner pid again so two takers cannot both enter.
- It duplicates `gate-locks.ts`; share one exclusive-lock helper.
- Lock-busy throws a stack trace; it should exit with a named exit code and one line.
- Test-only env var `TTE_POOL_RACE_DELAY_MS` sits in the production path; move it behind an injected seam.
- The original idea file (pool-claim-exclusive-lock) names the wrong test file; correct it.
