---
status: done
priority: low
added: 2026-12-08
---
# runs:tail and commit-pipeline --n strict integer

Goal: replace Number(flagValue(..., '--n')) with intFlagValue so `1e1`, `0x10`, ' 5' are rejected; guard the pattern in the lax-number-parse guard test.
