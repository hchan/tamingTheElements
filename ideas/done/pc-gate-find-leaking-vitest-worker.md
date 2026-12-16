---
status: done
added: 2026-12-15
sim: no
priority: medium
---

# PC gate: name the test file whose worker keeps a handle open

Step 1 of ideas/done/pc-gate-vitest-teardown-hang-watchdog.md (the watchdog, exit 125, shipped without it). On the PC unit lane run `vitest run --project core --project repo --reporter=hanging-process` (or `--teardown-timeout`) against sha 090bb165 and name the file that leaks (tests/repo/browser-slot.test.ts is the one named in e40fdc), then fix the leak. Needs the PC (pc:gate, no Mac).

## Findings (2026-12-16)

- check:pc on the PC unit lane, tests/repo/browser-slot.test.ts alone (job raw-20261216-082755-unit-d88ece): exit 0, no teardown hang. A single file does not reproduce it; the hang needs the loaded full run, so the cause is a worker-state leak, not a fd leak.
- Cause named: four tests called `main()` of tools/ci/browser-slot.ts inside the vitest worker. `runChild` does `setPriority(0, 19)` (the worker itself becomes nice 19, irreversible without privilege) and `main` does `process.removeAllListeners('SIGINT'|'SIGTERM'|'SIGHUP')` (drops the pool's handlers). Under PC load the niced worker missed the pool's terminate timeout ("Timeout terminating forks worker for test files tests/repo/browser-slot.test.ts").
- Fix: those tests run main() in a child (`runMain` spawnSync). Guard: an `afterAll` in the file asserts the worker's niceness and signal listener counts are unchanged; with main() run in-process it fails with "expected 19 to be +0".
- Not proven on the PC full run (needs a contended full unit lane); watch the next rc=124/125 for another named file.
