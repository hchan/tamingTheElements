---
status: done
added: 2026-11-30
sim: no
size: small
---

# Nightly: guarded Case A re-run when the PC passed the same sha

Summary of the Opus review of the PC gate vs Mac gate disagreement.

- No nightly stage reads `pc:gate status` today; the B1 note-only label is in flight.
- Proposal (guarded Case A): when the 23:00 Mac precheck is red but the PC passed that exact sha, allow ONE 02:00 `gate:commit` re-run after a clean install. The push still needs a Mac green.
- Gated on owner sign-off after about 7 nights of the labels.
- The "PC red blocks push" rule is dropped: the exact sha rarely matches and the Mac just passed the same tree.

Done: 2026-12-01 (owner sign-off: implement all nightly-* ideas). tools/ci/nightly-case-a.ts plus one call site in nightly-push.ts; tests/repo/nightly-case-a.test.ts.
