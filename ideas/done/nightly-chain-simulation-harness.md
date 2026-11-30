---
status: done
added: 2026-11-30
---

# Nightly chain simulation harness

`tools/ci/nightly-sim.ts` rehearses precheck, 02:00 push, diagnose and the fix loop (dry-run) against a scratch bare repo and clone, never the real origin. Built in WP nightly-chain-simulation-harness; run as `corepack pnpm exec tsx tools/ci/nightly-sim.ts setup|run clean|run red|schedule`.
