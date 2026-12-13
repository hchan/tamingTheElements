---
status: done
size: S
added: 2026-11-29
---
# Verify main on the PC and clear NOT PUSHED

On the PC via the router with --pc-only: (1) rerun tests/e2e/online-result.spec.ts on current main; (2) run gate:commit on current main sha (PC). The nightly refuses to push because the only green full run predates origin/main; a green gate:commit on a current sha clears it. Report each red with spec and message; fix small reds (cap 3 rounds), record flakes in known-red.json only if no other builder holds it.

Acceptance: gate:commit green on a main sha newer than origin/main, or a list of reds with proposed fixes. No laptop gates.

Done: merged on main as e33975098 Merge PC verify main gate fixes (pc-verify-main-gate).
