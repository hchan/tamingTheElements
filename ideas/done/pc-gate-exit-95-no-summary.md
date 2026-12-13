---
status: done
added: 2026-11-30
---
# pc:gate exit 95 "died before summary" is really the PC load guard giving up

Job raw-20261130-164036-unit-064e94 (19bd640) ended rc 95 after 1201 s with the log `PC busy: load 57, MemAvailable ...` and
no stage output. tools/ci/pc-job.ts waits 1200 s for load to drop, then `fail 95` before any stage runs. pc-gate-logic labelled it
"died before summary (no gate-summary.json fetched)" with stage `?`. Fix: name the cause "never started: PC busy (load N), gave
up after N s" and stage "none (never started)".
