---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool:check --next untested false positives

`untestedModules` listed covered modules (e2e-route-args, fun-noise, auto-queue-chain, nightly-fix-loop, nightly-fix-attempt, online-quick-rematch), wasting builders.
Files: `tools/ci/pool-check-next.ts`, `tests/repo/pool-next-untested.test.ts`.
Rules: tested when (a) `<name>-pure.ts` is tested or any `tests/repo/*<name>*.test.ts` exists, (b) any `tests/repo/*.test.ts` mentions the basename, (c) no `export` (script wrapper) or types-only.
