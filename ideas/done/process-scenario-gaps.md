---
status: done
added: 2026-11-30
---

# Process scenario gaps (found by tests/repo/process-scenarios.test.ts)

Each line is a scenario the pure modules could not express; the test has an `it.todo` for it.

- (c) DONE (freezeRefusal, rc 13 EXIT_PC_FROZEN, process-scenario-gaps): Freeze enforcement: `merge-queue.ts` only annotates a frozen merge via `postMergeMode`; nothing refuses a non-`--fix` merge, so "only --fix merges land" is a coordinator rule, not code. Add a pure `freezeRefusal({ frozen, fix })` and use it in the shell.
- (d) DONE (diagnose/exitFor 20/21/0 scenario in process-scenarios): `nightly:diagnose` exit 20/21: no such script or module exists on main (no package.json entry, no tools/ci file); the mapping cannot be tested until it lands.
- (e) DONE (conflictPlan in merge-queue-pure.ts, tests in process-scenarios): Ledger-only conflicts on `ready.md`/`queue.md` rows resolve inside the merge-queue IO shell (git calls); extract the decision into a pure function to test the rc.
- (f) DONE (cpu-slot main exits 77 under TTE_REQUIRE_FULL_GATE=1, scenario in process-scenarios): `TTE_REQUIRE_FULL_GATE` is not read anywhere on main; only the label text (`notGateCommitLine`) exists. Add a pure `fallbackSatisfiesGate(label, env)` where the nightly/merge consumer reads the gate result.

- All gaps closed; no it.todo remains in tests/repo/process-scenarios.test.ts.
