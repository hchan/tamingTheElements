---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Stale comment audit, tools and tests

Comment-only fixes; each claim cross-checked with `git grep`.

| file:line | old claim | evidence |
|---|---|---|
| tools/ci/evidence.ts:2 | shadow mode, not wired into any gate or pusher | `gate-evidence.ts` imports `appendEvidence`; `pusher.ts` imports `explainPush` |
| tools/ci/lease.ts:2 | not wired into any lock yet | `gate-locks.ts`, `browser-slot.ts`, `coord-state.ts`, `nightly-fix-state.ts` import it |
| tools/ci/run-ledger.ts:2 | not wired into any writer yet | `run-ledger-safe.ts` calls `appendRun`; `pc-greens.ts`, `nightly-push-source.ts` read it |
| tools/ci/nightly-red-unrelated.ts:3 | not wired into the push decision yet | `nightly-push-history.ts:9,101` calls `redsAreUnrelated` |
| tools/ci/progress-snapshot.ts:6 | pnpm script is not wired | `package.json:78` has `progress:snapshot` |
| tools/live-lobby-smoke.ts:86 | not wired into the live CLI yet | `tools/live-match.ts:12,137` calls `runLobbyJoinSmoke` |

Checked and left: tools/assets/hero-finish.ts:1 (still not imported by pack-sheets, true); check-builder comments (Mac fallback is real for check:builder per offload-routes.json); hourly-gate wording in pc-gate-logic.ts.
