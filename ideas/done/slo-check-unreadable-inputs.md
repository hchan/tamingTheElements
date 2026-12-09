---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# slo-check-unreadable-inputs

files: tools/ci/gate-miss.ts, tools/ci/slo-check.ts, tests/repo/slo-check.test.ts

`readMainLog` returns [] when git fails, so the gate SLO sees no commits and no missed slots and reports ok without saying so. A corrupt `lane-state`/`nightly-status.json` reads as "no data", and an unreadable merge lock reads as "free". Add `tryReadMainLog` (undefined on failure) and leave `readMainLog` unchanged for pc-gate.ts and pc-greens.ts. slo-check emits a warn finding `slo-inputs: <file> unreadable` for git failure or a file that exists but does not parse. A missing file stays quiet.

test: in a fixture repo without a `main` ref, or with a corrupt tte-gate/nightly-status.json, `main([])` returns >= 30 and slo-status.json names the input.

acceptance: the unreadable input shows in the status file and in the exit code. Missing-file behaviour is unchanged. gate:fast is green.

sim: no
size: S
