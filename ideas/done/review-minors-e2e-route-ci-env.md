---
status: done
added: 2026-11-30
sim: no
size: small
---

# Review minors: e2e-route CI env refusal (B9)

Minors from the B9 review (merged).

- No `main()` test covers the "Mac (CI)" line in `tools/ci/e2e-route.ts`.
- The remote-check helper is duplicated; use one.
- `CI=false` counts as set; only a truthy CI should count.
- docs/TESTING.md (Routing e2e to the PC) was not updated for the CI refusal.
