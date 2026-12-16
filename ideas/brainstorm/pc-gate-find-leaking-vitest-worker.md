---
status: idea
added: 2026-12-15
sim: no
priority: medium
---

# PC gate: name the test file whose worker keeps a handle open

Step 1 of ideas/done/pc-gate-vitest-teardown-hang-watchdog.md (the watchdog, exit 125, shipped without it). On the PC unit lane run `vitest run --project core --project repo --reporter=hanging-process` (or `--teardown-timeout`) against sha 090bb165 and name the file that leaks (tests/repo/browser-slot.test.ts is the one named in e40fdc), then fix the leak. Needs the PC (pc:gate, no Mac).
