---
status: done
added: 2026-12-17
priority: high
---
# Night of 2026-12-17 not pushed: nightly full e2e did not produce results

## Progress

Cause: the full job finished (rc=1, 384 passed, 3 failed) but the queue result fetch died on an ssh banner timeout (CtlError "PC unreachable (ssh failed)"), and fetchWithRetry only retried "(ssh 255" errors with 3 x 2 s, so the queue path never retried and results.json was lost.
Fix: tools/ci/e2e-route-remote.ts retries "PC unreachable (ssh failed)" too, and the queue fetch waits 6 x 20 s. Test: tests/repo/e2e-route-queue-fetch-unreachable.test.ts (fails without the fix). The router-yield candidate was not needed.

Evidence (coordinator, 2026-12-17 ~02:05 MST): nightly:diagnose exit 20, blocker "nightly not-run: no results.json" for 8ba063d. nightly-e2e-collect log: an earlier full job ended rc=1 after 8165 s (384 passed, 2.2 h) then "PC unreachable (ssh failed)" (banner timeout). pc:probe: load 22, router queue 11 queued with three builder short-lane jobs holding; the resubmitted nightly raw-20261217-060014-full-d710c9 is pending.

Goal: find why no results.json was fetched (rc=1 job: which specs; did collect lose the result on the ssh timeout?) and fix it with a test that fails without the fix. Candidate fixes: collect retries the fetch after an ssh banner timeout; builder short-lane jobs yield to a pending nightly full during 22:30-07:00 in the router queue. Never push by hand; never the Mac.

Closed 2026-12-19: shipped in 2fcbbda11
