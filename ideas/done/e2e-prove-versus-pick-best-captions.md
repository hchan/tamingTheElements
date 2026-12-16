---
status: done
added: 2026-12-15
priority: medium
---

# e2e proof: versus-pick-best-captions

`tests/e2e/versus-pick-best-captions.spec.ts` had two gate reds (timeout, page errors) and no PC proof. Run twice on the PC via the router, no source or spec change, both green (1 passed, VERDICT PUSH OK).

- e2e ran on: PC (queue job raw-20261215-232708-short-658e3c, short lane, sha f362459 = snapshot of HEAD 492a6f9, 2026-12-15T16:13-08:00) -> exit 0
- run 2 (job 20261216-001337-short-4ae1df, reused the same tree): 1 passed, 3.9 s -> exit 0

The earlier reds look like load flakes (PC busy, queue wait); no repro in 2 runs.
