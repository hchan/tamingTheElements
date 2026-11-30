---
status: idea
added: 2026-11-30
---

# Nightly sim follow-ups

1. Known gap, measured by the sim: no nightly stage (push, precheck, diagnose, fix loop) mentions pc:gate status; `gate:commit` is placed on the Mac in offload-routes.json while the PC gate can freeze. Decide whether the 02:00 push should read `pc:gate status` (and refuse or note a frozen gate).
2. The sim stubs `gate:commit`, installs and gh (it runs only injected sim tests); a real-gate variant on a tiny scratch tree would prove the gate wiring. The `red` scenario ends at the new-red verdict, so the gate-red path (green e2e, failing gate) is not exercised yet; add a `gate-red` scenario.
3. Add an npm script `nightly:sim` once package.json edits are allowed; the sim also does not run the real `nightly:diagnose` CLI or 05:00 slot (it uses the pure `diagnose`), nor `collect-and-fix` end to end.
