---
status: done
added: 2026-11-30
---

# Nightly sim follow-ups

1. Known gap, measured by the sim: no nightly stage (push, precheck, diagnose, fix loop) mentions pc:gate status; `gate:commit` is placed on the Mac in offload-routes.json while the PC gate can freeze. Decide whether the 02:00 push should read `pc:gate status` (and refuse or note a frozen gate).
2. The sim stubs `gate:commit`, installs and gh (it runs only injected sim tests); a real-gate variant on a tiny scratch tree would prove the gate wiring. The `red` scenario ends at the new-red verdict, so the gate-red path (green e2e, failing gate) is not exercised yet; add a `gate-red` scenario.
3. (moved to ideas/brainstorm/nightly-sim-npm-script.md) Add an npm script `nightly:sim` once package.json edits are allowed; the sim also does not run the real `nightly:diagnose` CLI or 05:00 slot (it uses the pure `diagnose`), nor `collect-and-fix` end to end.

## Progress (nightly-sim-followups, 2026-11-30)

- Item 1: already done for push and diagnose (nightly-push.ts writes `pcGate` into the push status, nightly-diagnose.ts prints `pc gate note:`; read-only note only). The sim now seeds a frozen PC red in `gate-red` and checks the push status note (agree-red, freeze on, failing item) and the diagnose brief line. Still open: precheck (23:00) and the fix loop do not mention pc:gate; whether the push should refuse on a frozen gate stays a separate decision.
- Item 2: the `gate-red` scenario already existed. Still open: the real-gate variant on a tiny scratch tree.
- Item 3: split into its own idea.

- Second pass (2026-11-30): nothing left that is a small, testable change. Remaining: (a) decide whether precheck (23:00) and the fix loop should echo the pc:gate note (read-only, same describePcGate helper) or only push and diagnose; (b) the real-gate variant on a tiny scratch tree is a separate M-size idea; (c) whether the push refuses on a frozen gate is an owner decision. Idea stays in brainstorm.

## Findings

2026-11-30: merged work is on main (360637bb8, 78e89b35a, nightly-sim-followups); moved to done.
