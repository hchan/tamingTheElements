---
status: done
added: 2026-12-01
sim: no | size: S
---

# Router --pc-attach compares the job sha against a placeholder

`tools/ci/e2e-route-remote.ts` (the `p.attach` branch) calls `followAndReport(..., '0000000', ...)`, so a reattached green job that records its real sha looks like a sha mismatch and exits 99. Found while making unknown sha red (e2e-route-unknown-sha-is-red); the reattach test in e2e-route-routed.test.ts uses a sha starting 0000000 to dodge it.

Shape: read the requested sha from the job's meta/status (or skip the requested-vs-ran check on attach and compare only ran vs HEAD).

Test: attach to a green job with a real sha equal to HEAD exits 0.
