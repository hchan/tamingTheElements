---
status: idea
added: 2026-11-30
---

# Builder vitest and typecheck on the PC, so ten builders do not drive laptop load to 45

Measured 2026-11-30: load1 reached 45 with ten builders; the PC ran only e2e and gate jobs. Each builder's `vitest`, `tsc` and `eslint` run on the Mac. Goal: a `pnpm check:pc [--files ..]` that submits typecheck, eslint of changed files and affected vitest to the PC unit lane via the existing job server and prints the failing file:line, and builder briefs use it instead of local runs. Use the routes in tools/ci/offload-routes.json; never run on the Mac unless TTE_ALLOW_MAC_E2E-style override is set by the coordinator.
Also: no new builder while another launch is under 5 minutes old (startup peak). Sim: no.
