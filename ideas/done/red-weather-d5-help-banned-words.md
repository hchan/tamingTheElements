---
status: done
added: 2026-11-29
---

# Red: weather-d5-help "Help lists the Sky lesson without banned words"

sim: no | size: S

Nightly e2e at c4cabb0 failed `tests/e2e/weather-d5-help.spec.ts` and it is not in `tools/ci/known-red.json`. Reproduce with `pnpm e2e -- tests/e2e/weather-d5-help.spec.ts` (router picks the machine). Either the Sky lesson text uses a banned player-facing word (Classic, Arcade, ruleset, Capture) or the spec is stale: fix the text or the spec, never both silently.

Files: tests/e2e/weather-d5-help.spec.ts, the Help screen text under src/ui/screens
Tests: the spec above, run twice before and after the change
Acceptance: spec green on merged main; record the result.

Also owed from the same night: `responsive.spec.ts` "menu, help, garrison and battle fit the viewport" (see done/responsive-spec-red-again-2026-11-29; re-run to confirm it is fixed on main).

## Progress

- 2026-11-29: weather-d5-help passed twice on PC on main; the red was a spec locator that also matched "Changing sky.", fixed by ceed448d5 after the nightly ran.
- 2026-11-29: responsive.spec.ts (incl. "menu, help, garrison and battle fit the viewport") green twice on main 80d7bd5d0: 18 passed each. e2e ran on: PC (job 20261129-170843-short-0577b6, short lane) -> exit 0; e2e ran on: PC (job 20261129-171209-short-5d59ca, short lane) -> exit 0.
