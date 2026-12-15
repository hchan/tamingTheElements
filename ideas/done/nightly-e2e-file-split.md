---
status: done
added: 2026-12-15
priority: medium
---
# nightly-e2e file split

tools/ci/nightly-e2e.ts was 575 lines. Moved status file IO, router output helpers, tier specs, collect verdict and free resources into tools/ci/nightly-e2e-helpers.ts; the original re-exports the public names, so no caller or test changes. Result: 496 lines.
