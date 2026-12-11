---
status: done
priority: low
added: 2026-12-08
sim: no
---
# Precheck blocker keeps the env suffix

`lastLine` in tools/ci/nightly-collect-precheck.ts cuts at 300 chars and drops the trailing `[claude-env keys: ...]` suffix. Keep the suffix, trim the middle, stay bounded.
