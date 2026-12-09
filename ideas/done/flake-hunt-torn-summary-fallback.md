---
status: done
priority: low
added: 2026-12-08
---
# flake-hunt: torn router summary falls back

Goal: runAndRecord in tools/ci/flake-hunt.ts treats an unreadable, non-array or row-less router summary as missing and records fallbackRows, so the run's own status/error is never hidden.
