---
status: done
sim: no
size: S
added: 2026-12-01
---
# pc-contract test red: fake job ends rc 98

tests/repo/pc-contract.test.ts "detached" and "foreground (young WSL)" fail: the fake job.sh body exits 0 without
setting TESTED_SHA, and finish() in tools/ci/pc-job.ts (e2e-route-unknown-sha-is-red) turns that into rc 98.
Fixture was wrong (real jobs always record the sha after checkout). Fix: fixture sets TESTED_SHA; new test keeps
"no sha => rc 98" covered.
