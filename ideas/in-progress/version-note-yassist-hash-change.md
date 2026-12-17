---
status: in-progress
added: 2026-12-17
priority: low
---
# Note in version.ts that yAssist hashes change

Goal: add a short comment in src/core/sim/version.ts and docs/DETERMINISM.md that the assist block grows (74 to 138 ints) only with yAssist on, so state hashes differ then; goldens unaffected. Follow-up from the gem-shards determinism review (minor). Blocked-by: assist-hit-gem-shards merged. sim: yes (comment only).
