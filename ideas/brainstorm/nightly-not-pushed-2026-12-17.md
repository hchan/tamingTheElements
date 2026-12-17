---
status: idea
added: 2026-12-17
priority: high
---
# Night of 2026-12-17 not pushed: nightly full e2e did not produce results

Evidence (coordinator, 2026-12-17 ~02:05 MST): nightly:diagnose exit 20, blocker "nightly not-run: no results.json" for 8ba063d. nightly-e2e-collect log: an earlier full job ended rc=1 after 8165 s (384 passed, 2.2 h) then "PC unreachable (ssh failed)" (banner timeout). pc:probe: load 22, router queue 11 queued with three builder short-lane jobs holding; the resubmitted nightly raw-20261217-060014-full-d710c9 is pending.

Goal: find why no results.json was fetched (rc=1 job: which specs; did collect lose the result on the ssh timeout?) and fix it with a test that fails without the fix. Candidate fixes: collect retries the fetch after an ssh banner timeout; builder short-lane jobs yield to a pending nightly full during 22:30-07:00 in the router queue. Never push by hand; never the Mac.
