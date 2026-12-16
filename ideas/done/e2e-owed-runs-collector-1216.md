---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Owed e2e verifications: one PC window (2026-12-16)

Run these in one quiet PC window, each through the router in the foreground:
1. [stage-hazards-spec-verify](../brainstorm/stage-hazards-spec-verify.md): `corepack pnpm e2e -- tests/e2e/stage-hazards.spec.ts --repeat-each 5`; if flaky use `expect.poll` on `#liveRegion`.
2. [damage-numbers-setting-e2e-owed-run](../brainstorm/damage-numbers-setting-e2e-owed-run.md): `corepack pnpm e2e -- tests/e2e/damage-numbers-setting.spec.ts --repeat-each=3` with SHOT_DIR set; look at the two shots.
3. [axe-moderate-record-counts](../brainstorm/axe-moderate-record-counts.md): `corepack pnpm e2e -- tests/e2e/a11y.spec.ts`; copy the `axe-moderate "<screen>": N [rule ids]` lines into tests/e2e/fixtures/axe-moderate.json.
Acceptance: all three child ideas are moved to done (or re-filed with a measured cause); copy each `e2e ran on:` line.
Why owed: PC short lane queued over 20 min each, see [pc-e2e-short-lane-starvation-1216](../brainstorm/pc-e2e-short-lane-starvation-1216.md).
