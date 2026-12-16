---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Fix post-merge red of the e2e retry ratchet

Cause: `merge:queue` rc=7 because `tests/repo/ideas-queue.test.ts` rejected `ideas/brainstorm/e2e-remove-spec-retries.md` with
`status: brainstorm` (brainstorm files must use `status: idea`). The guard test itself was fine.
Fix: set `status: idea` in that file; guard test and allowlist unchanged.
