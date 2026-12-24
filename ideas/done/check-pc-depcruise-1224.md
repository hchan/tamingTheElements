---
status: done
priority: medium
added: 2026-12-24
---

# check:pc runs the module rules

## Problem
`check:pc` skipped `depcruise`, which merge:queue runs. On 2026-12-24 one branch passed its check and its merge was reverted (`platform-is-leaf`); a second branch had the same kind of fault.

## Outcome
Done 2026-12-24. `buildCheckCommand` in `tools/ci/check-pc.ts` adds `pnpm depcruise` when `src/` or the rule file changed. Pinned by `tests/repo/check-pc.test.ts`.
